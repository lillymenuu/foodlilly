import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import {
  carregarLancamentosAnalise,
  lerFiltros,
  listarContasAnalise,
} from "../_comum/dados";
import { TelaDre } from "./tela-dre";

export const metadata: Metadata = { title: "DRE · foodlilly" };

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
  const f = lerFiltros(await searchParams);
  const contas = await listarContasAnalise(negocioId);
  const conta = contas.some((c) => c.id === f.contaPedida) ? f.contaPedida : null;
  const todos = await carregarLancamentosAnalise(negocioId, f.anterior.inicio, f.periodo.fim, conta);
  const inicio = f.periodo.inicio;

  return (
    <TelaDre
      contas={contas.map(({ id, nome, padrao }) => ({ id, nome, padrao }))}
      filtros={{ periodo: f.periodo, anterior: f.anterior, conta, regime: f.regime, hoje: f.hoje }}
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
