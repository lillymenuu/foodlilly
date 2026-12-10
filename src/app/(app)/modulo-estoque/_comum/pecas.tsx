"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";

import { formatarPercentual } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import {
  diasAte,
  formatarQtd,
  nivelDe,
  proximaValidade,
  situacaoDe,
  SITUACOES,
  type CadastroEstoque,
} from "./tipos";

/** Itens por página nas telas de estoque (grade e lista). */
export const POR_PAGINA = 20;

/** Aviso de validade do lote que vence primeiro (vencido ou em até 7 dias). */
export function avisoValidade(c: CadastroEstoque) {
  const v = proximaValidade(c.lotes);
  if (!v) return null;
  const dias = diasAte(v);
  if (dias < 0) return { texto: "Lote vencido", classe: "text-destructive" };
  if (dias === 0) return { texto: "Lote vence hoje", classe: "text-destructive" };
  if (dias <= 7)
    return { texto: `Lote vence em ${plural(dias, "dia", "dias")}`, classe: "text-amber-700" };
  return null;
}

export function Nivel({ c, unidade }: { c: CadastroEstoque; unidade: string }) {
  const s = SITUACOES[situacaoDe(c)];
  const nivel = nivelDe(c);
  if (nivel == null)
    return <p className="text-[11px] text-muted-foreground">Mínimo não definido</p>;
  return (
    <div className="flex flex-col gap-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", s.barra)}
          style={{ width: `${Math.min(100, Math.max(0, nivel * 100))}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span title={`Estoque mínimo (${unidade})`}>
          Mín: {c.minimo != null ? formatarQtd(c.minimo) : "—"}
        </span>
        <span className={cn("font-semibold", s.texto)}>{formatarPercentual(nivel, 0)}</span>
        <span title={`Ponto de pedido (${unidade})`}>
          Ped: {c.pontoPedido != null ? formatarQtd(c.pontoPedido) : "—"}
        </span>
      </div>
    </div>
  );
}

/** Páginas: anterior, números (com "…" quando são muitas) e próxima. */
export function Paginacao({
  pagina,
  total,
  inicio,
  fim,
  itens,
  onPagina,
}: {
  pagina: number;
  total: number;
  inicio: number;
  fim: number;
  itens: number;
  onPagina: (p: number) => void;
}) {
  // Primeira, última e as vizinhas da atual; o resto vira "…".
  const numeros = Array.from({ length: total }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === total || Math.abs(n - pagina) <= 1,
  );
  const comReticencias = numeros.flatMap((n, i) =>
    i > 0 && n - numeros[i - 1] > 1 ? (["…", n] as const) : ([n] as const),
  );
  const botao =
    "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav
      aria-label="Páginas"
      className="flex flex-col items-center justify-between gap-3 sm:flex-row"
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        Mostrando {inicio}–{fim} de {itens}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPagina(pagina - 1)}
          disabled={pagina === 1}
          className={cn(botao, "gap-1 bg-card ring-1 ring-foreground/10 hover:bg-muted")}
          aria-label="Página anterior"
        >
          <ChevronLeft className="size-4" />
          <span className="hidden sm:inline">Anterior</span>
        </button>
        {comReticencias.map((n, i) =>
          n === "…" ? (
            <span key={`r${i}`} className="px-1 text-muted-foreground" aria-hidden>
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onPagina(n)}
              aria-current={n === pagina ? "page" : undefined}
              aria-label={`Página ${n}`}
              className={cn(
                botao,
                n === pagina
                  ? "bg-primary text-primary-foreground"
                  : "bg-card ring-1 ring-foreground/10 hover:bg-muted",
              )}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPagina(pagina + 1)}
          disabled={pagina === total}
          className={cn(botao, "gap-1 bg-card ring-1 ring-foreground/10 hover:bg-muted")}
          aria-label="Próxima página"
        >
          <span className="hidden sm:inline">Próxima</span>
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
