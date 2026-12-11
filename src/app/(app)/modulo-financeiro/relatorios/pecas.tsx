"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

import { NumeroAnimado } from "@/components/numero-animado";
import { formatarMoeda, formatarPercentual } from "@/lib/numero-br";

export const pct = (f: number | null, casas = 1) => (f === null ? "–" : formatarPercentual(f, casas));

/** Indicador do topo das abas: ícone, rótulo, valor (animado se for número) e rodapé. */
export function Kpi({
  icone: Icone,
  rotulo,
  valor,
  formato = formatarMoeda,
  texto,
  rodape,
  selo,
  tom,
}: {
  icone: LucideIcon;
  rotulo: string;
  valor?: number;
  formato?: (v: number) => string;
  /** Em vez do número animado. */
  texto?: string;
  rodape?: React.ReactNode;
  selo?: React.ReactNode;
  tom?: "positivo" | "negativo";
}) {
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-10 items-center justify-center rounded-xl bg-muted">
          <Icone className="size-5" strokeWidth={1.75} />
        </span>
        {selo}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{rotulo}</p>
        <p
          className={cn(
            "mt-1 truncate text-xl font-bold sm:text-2xl",
            tom === "positivo" && "text-success",
            tom === "negativo" && "text-destructive",
          )}
        >
          {texto ?? <NumeroAnimado valor={valor ?? 0} formato={formato} />}
        </p>
      </div>
      {rodape && <p className="mt-auto text-xs text-muted-foreground">{rodape}</p>}
    </article>
  );
}

/** Lista com barra de participação (ex.: maiores gastos). */
export function ListaBarras({
  itens,
  cor = "bg-primary",
  fundo = "bg-primary-soft",
  vazio,
}: {
  itens: { chave: string; nome: string; detalhe?: string; total: number; extra?: React.ReactNode }[];
  cor?: string;
  fundo?: string;
  vazio: string;
}) {
  const maior = Math.max(...itens.map((i) => i.total), 0);
  const soma = itens.reduce((s, i) => s + i.total, 0);
  if (!itens.length) return <p className="py-6 text-center text-sm text-muted-foreground">{vazio}</p>;
  return (
    <ul className="flex flex-col gap-3.5">
      {itens.map((i) => (
        <li key={i.chave}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-medium">{i.nome}</span>
              {i.detalhe && <span className="text-xs text-muted-foreground"> · {i.detalhe}</span>}
            </span>
            <span className="flex shrink-0 items-center gap-2 tabular-nums">
              {i.extra}
              <span className="font-semibold">{formatarMoeda(i.total)}</span>
              {soma > 0 && <span className="text-xs text-muted-foreground">{pct(i.total / soma, 0)}</span>}
            </span>
          </div>
          <div className={cn("mt-1.5 h-2 overflow-hidden rounded-full", fundo)}>
            <div className={cn("h-full rounded-full", cor)} style={{ width: `${maior ? Math.max((i.total / maior) * 100, 2) : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
