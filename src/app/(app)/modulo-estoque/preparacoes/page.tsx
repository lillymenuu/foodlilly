import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarEstoquePreparacoes } from "./dados";
import { TelaEstoquePreparacoes } from "./tela-preparacoes";

export const metadata: Metadata = { title: "Estoque de preparações · foodlilly" };

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection(); // dados do negócio: sempre lidos na hora
  const negocioId = await obterNegocioAtualId();
  const dados = await carregarEstoquePreparacoes(negocioId);
  return <TelaEstoquePreparacoes {...dados} />;
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-60 rounded-2xl" />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-72 rounded-2xl" />
        ))}
      </div>
    </>
  );
}
