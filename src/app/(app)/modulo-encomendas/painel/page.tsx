import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarModulo } from "../_comum/dados";
import { TelaPainel } from "./tela-painel";

export const metadata: Metadata = { title: "Painel de encomendas · foodlilly" };

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  const negocioId = await obterNegocioAtualId();
  const d = await carregarModulo(negocioId);
  return <TelaPainel encomendas={d.encomendas} clientes={d.clientes} catalogo={d.catalogo} entrega={d.entrega} hoje={d.hoje} />;
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl xl:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </>
  );
}
