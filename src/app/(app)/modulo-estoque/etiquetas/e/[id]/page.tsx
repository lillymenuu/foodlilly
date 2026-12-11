import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CalendarClock, CircleCheck, CircleX, Clock } from "lucide-react";
import { cn } from "cn";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CONSERVACAO, dataCurta, dataHoraCurta, horaCurta } from "@/lib/etiquetas";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarEmitida } from "../../dados";
import { SITUACAO_VALIDADE, situacaoValidade } from "../../tipos";

export const metadata: Metadata = { title: "Etiqueta · foodlilly" };

/** Destino do QR de rastreio: os dados da etiqueta como saíram e se ainda está na validade. */
export default function Page({ params }: PageProps<"/modulo-estoque/etiquetas/e/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-md rounded-2xl" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

const ICONE = { valida: CircleCheck, hoje: Clock, vencida: CircleX };
const FUNDO = {
  valida: "bg-success text-white",
  hoje: "bg-highlight text-highlight-foreground",
  vencida: "bg-destructive text-white",
};

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  const negocioId = await obterNegocioAtualId();
  const e = await carregarEmitida(negocioId, id);
  if (!e) notFound();

  const validade = new Date(e.validadeEm);
  const situacao = situacaoValidade(validade);
  const Icone = ICONE[situacao];
  const linhas = [
    ["Conservação", CONSERVACAO[e.conservacao].rotulo],
    ["Manipulado em", dataHoraCurta(new Date(e.manipuladoEm))],
    ["Responsável", e.responsavel],
    ["Lote", e.lote],
    ["Quantidade", e.quantidade],
    ["Instrução", e.instrucao],
    ["Impressa em", `${dataHoraCurta(new Date(e.criadoEm))} · ${e.copias} ${e.copias === 1 ? "cópia" : "cópias"}`],
  ].filter((l): l is [string, string] => Boolean(l[1]));

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <section className="overflow-hidden rounded-2xl border bg-card">
        <div className={cn("flex items-center gap-3 px-5 py-4", FUNDO[situacao])}>
          <Icone className="size-7 shrink-0" />
          <div>
            <p className="text-lg font-semibold">{SITUACAO_VALIDADE[situacao].rotulo}</p>
            <p className="text-sm opacity-90">
              {situacao === "vencida" ? "Venceu" : "Vence"} em {dataCurta(validade)} às {horaCurta(validade)}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start gap-3">
            <CalendarClock className="mt-1 size-5 shrink-0 text-primary" />
            <h1 className="text-xl font-semibold tracking-tight">{e.nome}</h1>
          </div>
          <dl className="flex flex-col divide-y rounded-xl border text-sm">
            {linhas.map(([rotulo, valor]) => (
              <div key={rotulo} className="flex gap-3 px-4 py-2.5">
                <dt className="w-32 shrink-0 text-muted-foreground">{rotulo}</dt>
                <dd className="min-w-0 font-medium break-words">{valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <Button variant="outline" size="lg" className="h-11" render={<Link href="/modulo-estoque/etiquetas" />}>
        <ArrowLeft data-icon="inline-start" />
        Ir para Etiquetas
      </Button>
    </div>
  );
}
