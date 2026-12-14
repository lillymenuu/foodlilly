import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarEncomenda } from "../../../_comum/dados";
import { AcoesOrdem } from "./acoes-ordem";

export const metadata: Metadata = { title: "Ordem de produção · foodlilly" };

/** Destino do QR da ordem de produção: a ordem e os botões da produção. */
export default function Page({ params }: PageProps<"/modulo-encomendas/pedidos/ordem/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-[32rem] w-full max-w-xl rounded-2xl" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  const negocioId = await obterNegocioAtualId();
  const e = await carregarEncomenda(negocioId, id);
  if (!e) notFound();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <Button variant="ghost" className="self-start" render={<Link href="/modulo-encomendas/pedidos" />}>
        <ArrowLeft data-icon="inline-start" />
        Pedidos
      </Button>
      <AcoesOrdem encomenda={e} />
    </div>
  );
}
