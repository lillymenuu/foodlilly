import { Suspense } from "react";
import type { Metadata } from "next";
import { and, eq, isNull, sql } from "drizzle-orm";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { encomendas } from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { listarClientes } from "../_comum/dados";
import { hojeBr } from "../_comum/tipos";
import { TelaClientes, type ResumoCliente } from "./tela-clientes";

export const metadata: Metadata = { title: "Clientes · foodlilly" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="h-40 rounded-2xl" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-52 rounded-2xl" />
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
  await connection();
  const negocioId = await obterNegocioAtualId();
  const [lista, resumos] = await Promise.all([
    listarClientes(negocioId),
    db
      .select({
        clienteId: encomendas.clienteId,
        pedidos: sql<number>`count(*)::int`,
        total: sql<number>`coalesce(sum(${encomendas.total}), 0)::float`,
        ultima: sql<string | null>`max(${encomendas.dataEntrega})::text`,
      })
      .from(encomendas)
      .where(and(eq(encomendas.negocioId, negocioId), isNull(encomendas.canceladaEm)))
      .groupBy(encomendas.clienteId),
  ]);
  const porCliente: Record<string, ResumoCliente> = {};
  for (const r of resumos) if (r.clienteId) porCliente[r.clienteId] = { pedidos: r.pedidos, total: r.total, ultima: r.ultima };
  return <TelaClientes clientes={lista} resumos={porCliente} hoje={hojeBr()} />;
}
