import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarFichasProducao } from "./dados";
import { TelaFichasProducao } from "./tela-fichas-producao";

export const metadata: Metadata = { title: "Ficha de produção · foodlilly" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="h-60 rounded-2xl" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        </>
      }
    >
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection(); // dados do negócio: sempre lidos na hora
  const negocioId = await obterNegocioAtualId();
  const dados = await carregarFichasProducao(negocioId);
  return <TelaFichasProducao {...dados} />;
}
