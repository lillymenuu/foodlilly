import { Suspense } from "react";
import type { Metadata } from "next";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import {
  categoriasFinanceiras,
  contasBancarias,
  fornecedores,
  lancamentos,
} from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { hojeBr } from "../gastos-recebimentos/tipos";
import { periodoAnterior, type LancamentoDre, type Regime } from "./calculo";
import { TelaDre } from "./tela-dre";

export const metadata: Metadata = { title: "DRE · foodlilly" };

const dataValida = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;

export default function Page({
  searchParams,
}: PageProps<"/modulo-financeiro/dre">) {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({
  searchParams,
}: {
  searchParams: PageProps<"/modulo-financeiro/dre">["searchParams"];
}) {
  await connection();
  const negocioId = await obterNegocioAtualId();
  const sp = await searchParams;

  // Período: o mês atual, se não vier no endereço.
  const hoje = hojeBr();
  const fimDoMes = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7), 0))
    .toISOString()
    .slice(0, 10);
  let inicio = dataValida(sp.inicio) ?? `${hoje.slice(0, 7)}-01`;
  let fim = dataValida(sp.fim) ?? fimDoMes;
  if (inicio > fim) [inicio, fim] = [fim, inicio];
  const anterior = periodoAnterior(inicio, fim);
  const regime: Regime = sp.regime === "competencia" ? "competencia" : "caixa";

  const contas = await db
    .select({
      id: contasBancarias.id,
      nome: contasBancarias.nome,
      padrao: contasBancarias.padrao,
    })
    .from(contasBancarias)
    .where(eq(contasBancarias.negocioId, negocioId))
    .orderBy(desc(contasBancarias.padrao), asc(contasBancarias.criadoEm));
  const conta =
    typeof sp.conta === "string" && contas.some((c) => c.id === sp.conta)
      ? sp.conta
      : null;

  const principal = alias(categoriasFinanceiras, "principal");
  const linhas = await db
    .select({
      data: lancamentos.data,
      grupo: lancamentos.grupo,
      chave: principal.chave,
      chavePropria: categoriasFinanceiras.chave,
      principal: principal.nome,
      subcategoria: categoriasFinanceiras.nome,
      fornecedor: fornecedores.nome,
      pessoaNome: lancamentos.pessoaNome,
      valor: lancamentos.valor,
      pago: lancamentos.pago,
    })
    .from(lancamentos)
    .innerJoin(categoriasFinanceiras, eq(categoriasFinanceiras.id, lancamentos.categoriaId))
    .leftJoin(principal, eq(principal.id, categoriasFinanceiras.paiId))
    .leftJoin(fornecedores, eq(fornecedores.id, lancamentos.fornecedorId))
    .where(
      and(
        eq(lancamentos.negocioId, negocioId),
        gte(lancamentos.data, anterior.inicio),
        lte(lancamentos.data, fim),
        ...(conta ? [eq(lancamentos.contaId, conta)] : []),
      ),
    );

  const todos: LancamentoDre[] = linhas.map((l) => ({
    data: l.data,
    grupo: l.grupo,
    chave: l.chave ?? l.chavePropria,
    // Lançamento sempre aponta para uma subcategoria; sem principal, ela mesma é a linha.
    principal: l.principal ?? l.subcategoria,
    subcategoria: l.subcategoria,
    pessoa: l.fornecedor ?? l.pessoaNome,
    valor: l.valor,
    pago: l.pago,
  }));

  return (
    <TelaDre
      contas={contas}
      conta={conta}
      periodo={{ inicio, fim }}
      anterior={anterior}
      regime={regime}
      hoje={hoje}
      lancamentos={todos.filter((l) => l.data >= inicio)}
      lancamentosAnteriores={todos.filter((l) => l.data < inicio)}
    />
  );
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-28 rounded-2xl" />
      <Skeleton className="h-32 rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </>
  );
}
