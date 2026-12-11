"use client";

import { cn } from "cn";

/** Peças comuns dos gráficos no estilo TailAdmin (painel do SuperAdmin e Dashboard do cliente). */

/** Eixos discretos (texto cinza, sem linhas) e grade só na horizontal. */
export const EIXO = {
  tickLine: false,
  axisLine: false,
  fontSize: 12,
  tick: { fill: "var(--muted-foreground)" },
} as const;
export const GRADE = { vertical: false, stroke: "var(--border)" } as const;

export const ANIMACAO = {
  animationDuration: 800,
  animationEasing: "ease-out" as const,
};

export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-12" -> "dez/26". */
export const mesAno = (m: string) => `${MESES[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;

/** Caixa do tooltip: título e linhas com cor, rótulo e valor. */
export function Caixa({
  titulo,
  linhas,
}: {
  titulo: string;
  linhas: { cor?: string; rotulo: string; valor: string }[];
}) {
  return (
    <div className="min-w-40 rounded-lg bg-card px-3 py-2 text-xs shadow-lg ring-1 ring-foreground/10">
      <p className="mb-1 font-semibold">{titulo}</p>
      {linhas.map((l) => (
        <p key={l.rotulo} className="flex items-center gap-2">
          {l.cor && (
            <span className="size-2.5 rounded-sm" style={{ background: l.cor }} />
          )}
          <span className="text-muted-foreground">{l.rotulo}</span>
          <span className="ml-auto font-semibold tabular-nums">{l.valor}</span>
        </p>
      ))}
    </div>
  );
}

/** Abas pequenas no canto do card (como "Dia | Semana"). */
export function Abas<T extends string>({
  opcoes,
  valor,
  onValor,
  rotulo,
}: {
  opcoes: Record<T, string>;
  valor: T;
  onValor: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex gap-0.5 rounded-lg bg-muted p-0.5">
      {(Object.keys(opcoes) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={valor === k}
          onClick={() => onValor(k)}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            valor === k
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {opcoes[k]}
        </button>
      ))}
    </div>
  );
}
