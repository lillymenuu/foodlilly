import { Suspense } from "react";
import type { Metadata } from "next";
import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { contasBancarias, fornecedores, lancamentos } from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { garantirCategoriasPadrao, listarCategorias } from "../contas/dados-categorias";
import { hojeBr } from "../gastos-recebimentos/tipos";
import { TelaCupom } from "./tela-cupom";

export const metadata: Metadata = { title: "Escanear cupom · foodlilly" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="h-24 rounded-2xl" />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
            <Skeleton className="h-[34rem] rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </>
      }
    >
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  const negocioId = await obterNegocioAtualId();
  const contas = await db
    .select({ id: contasBancarias.id, nome: contasBancarias.nome, padrao: contasBancarias.padrao })
    .from(contasBancarias)
    .where(eq(contasBancarias.negocioId, negocioId))
    .orderBy(desc(contasBancarias.padrao), asc(contasBancarias.criadoEm));
  if (contas.length) await garantirCategoriasPadrao(negocioId);

  const [categorias, listaFornecedores, recentes] = await Promise.all([
    listarCategorias(negocioId),
    db
      .select({ id: fornecedores.id, nome: fornecedores.nome })
      .from(fornecedores)
      .where(eq(fornecedores.negocioId, negocioId))
      .orderBy(asc(fornecedores.nome)),
    db
      .select({
        id: lancamentos.id,
        data: lancamentos.data,
        valor: lancamentos.valor,
        descricao: lancamentos.descricao,
        loja: fornecedores.nome,
      })
      .from(lancamentos)
      .leftJoin(fornecedores, eq(fornecedores.id, lancamentos.fornecedorId))
      .where(and(eq(lancamentos.negocioId, negocioId), isNotNull(lancamentos.nfceChave)))
      .orderBy(desc(lancamentos.criadoEm))
      .limit(10),
  ]);

  return (
    <TelaCupom
      contas={contas}
      categorias={categorias}
      fornecedores={listaFornecedores}
      recentes={recentes}
      hoje={hojeBr()}
    />
  );
}
