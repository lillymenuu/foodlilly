import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarEstoqueInsumos } from "./dados";
import { TelaEstoqueInsumos } from "./tela-estoque";

export const metadata: Metadata = { title: "Estoque de insumos · foodlilly" };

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
  const dados = await carregarEstoqueInsumos(negocioId);
  return <TelaEstoqueInsumos {...dados} />;
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-60 rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 min-[1400px]:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-96 rounded-2xl" />
        ))}
      </div>
    </>
  );
}
