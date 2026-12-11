import { Suspense } from "react";
import type { Metadata } from "next";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { contasBancarias, lancamentos, negocios } from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import {
  carregarLancamentosAnalise,
  lerFiltros,
  listarContasAnalise,
} from "../_comum/dados";
import { saldosDasContas } from "../saldos";
import { TelaRelatorios } from "./tela-relatorios";

export const metadata: Metadata = {
  title: "Gráficos e relatórios · foodlilly",
};

export default function Page({
  searchParams,
}: PageProps<"/modulo-financeiro/relatorios">) {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({
  searchParams,
}: {
  searchParams: PageProps<"/modulo-financeiro/relatorios">["searchParams"];
}) {
  await connection();
  const negocioId = await obterNegocioAtualId();
  const f = lerFiltros(await searchParams);
  const contas = await listarContasAnalise(negocioId);
  const conta = contas.some((c) => c.id === f.contaPedida) ? f.contaPedida : null;
  const consideradas = conta ? contas.filter((c) => c.id === conta) : contas;
  const { inicio, fim } = f.periodo;

  const [todos, saldos, antesDoInicio, [negocio]] = await Promise.all([
    carregarLancamentosAnalise(negocioId, f.anterior.inicio, fim, conta),
    saldosDasContas(negocioId),
    // Movimento pago de cada conta entre a data do saldo inicial e o início do período.
    consideradas.length
      ? db
          .select({
            id: contasBancarias.id,
            movimento: sql<string>`coalesce(sum(case when ${lancamentos.grupo} = 'recebimentos' then ${lancamentos.valor} else -${lancamentos.valor} end), 0)`,
          })
          .from(contasBancarias)
          .leftJoin(
            lancamentos,
            and(
              eq(lancamentos.contaId, contasBancarias.id),
              eq(lancamentos.pago, true),
              gte(lancamentos.data, contasBancarias.dataSaldoInicial),
              lt(lancamentos.data, inicio),
            ),
          )
          .where(
            and(
              eq(contasBancarias.negocioId, negocioId),
              inArray(
                contasBancarias.id,
                consideradas.map((c) => c.id),
              ),
            ),
          )
          .groupBy(contasBancarias.id)
      : Promise.resolve([]),
    db
      .select({ nome: negocios.nome })
      .from(negocios)
      .where(eq(negocios.id, negocioId))
      .limit(1),
  ]);

  // Saldo no início do período: contas abertas até lá (saldo inicial + movimento pago).
  // Contas abertas no meio do período entram no dia da abertura.
  const movimento = new Map(antesDoInicio.map((m) => [m.id, Number(m.movimento)]));
  let saldoInicio = 0;
  const aberturas: { data: string; valor: number }[] = [];
  for (const c of consideradas) {
    if (c.dataSaldoInicial <= inicio) saldoInicio += c.saldoInicial + (movimento.get(c.id) ?? 0);
    else if (c.dataSaldoInicial <= fim) aberturas.push({ data: c.dataSaldoInicial, valor: c.saldoInicial });
  }
  const abertura = new Map(consideradas.map((c) => [c.id, c.dataSaldoInicial]));
  const saldoAtual = consideradas.reduce((s, c) => s + (saldos.get(c.id) ?? 0), 0);

  return (
    <TelaRelatorios
      contas={contas.map(({ id, nome, padrao }) => ({ id, nome, padrao }))}
      filtros={{ periodo: f.periodo, anterior: f.anterior, conta, regime: f.regime, hoje: f.hoje }}
      lancamentos={todos.filter((l) => l.data >= inicio)}
      lancamentosAnteriores={todos.filter((l) => l.data < inicio)}
      saldo={{
        inicio: Math.round(saldoInicio * 100) / 100,
        atual: Math.round(saldoAtual * 100) / 100,
        aberturas,
        // Lançamentos antes da data do saldo inicial da conta não mexem no saldo.
        ignorar: todos
          .filter((l) => l.data >= inicio && l.data < (abertura.get(l.contaId) ?? ""))
          .map((l) => l.id),
      }}
      negocio={negocio?.nome ?? ""}
    />
  );
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-28 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-12 rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </>
  );
}
