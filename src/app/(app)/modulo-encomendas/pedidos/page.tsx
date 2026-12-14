import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarModulo } from "../_comum/dados";
import { TelaPedidos } from "./tela-pedidos";

export const metadata: Metadata = { title: "Pedidos · foodlilly" };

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
  return <TelaPedidos encomendas={d.encomendas} clientes={d.clientes} catalogo={d.catalogo} entrega={d.entrega} hoje={d.hoje} />;
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-10 w-96 max-w-full rounded-full" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </>
  );
}
