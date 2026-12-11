import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, CircleAlert, type LucideIcon } from "lucide-react";
import { cn } from "cn";

import { formatarPercentual } from "@/lib/numero-br";

/** Peças visuais das telas de análise do Financeiro (DRE, Gráficos e relatórios). */

/** Variação em relação ao período anterior; `melhorMaior` decide a cor (custos sobem = ruim). */
export function Variacao({
  atual,
  anterior,
  melhorMaior = true,
}: {
  atual: number;
  anterior: number;
  melhorMaior?: boolean;
}) {
  if (anterior === 0) return null;
  const v = (atual - anterior) / Math.abs(anterior);
  if (!Number.isFinite(v) || Math.abs(v) < 0.0005) return null;
  return <SeloVariacao fracao={v} bom={melhorMaior ? v > 0 : v < 0} />;
}

export function SeloVariacao({ fracao, bom }: { fracao: number; bom: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        bom ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
      )}
      title="Em relação ao período anterior"
    >
      {fracao > 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
      {formatarPercentual(Math.abs(fracao), 1)}
    </span>
  );
}

/** Card com título (ícone opcional), subtítulo e ações à direita. */
export function Bloco({
  titulo,
  subtitulo,
  icone: Icone,
  acoes,
  className,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  icone?: LucideIcon;
  acoes?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icone && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Icone className="size-5" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{titulo}</h2>
            {subtitulo && <p className="text-sm text-muted-foreground">{subtitulo}</p>}
          </div>
        </div>
        {acoes && <div className="flex flex-wrap items-center gap-3">{acoes}</div>}
      </div>
      {children}
    </section>
  );
}

/** Legenda de séries (cor + nome), sempre visível. */
export function Legenda({ itens }: { itens: { cor: string; rotulo: string; tracejado?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {itens.map((i) => (
        <li key={i.rotulo} className="flex items-center gap-1.5">
          {i.tracejado ? (
            <span className="w-4 border-t-2 border-dashed" style={{ borderColor: i.cor }} />
          ) : (
            <span className="size-2.5 rounded-sm" style={{ background: i.cor }} />
          )}
          {i.rotulo}
        </li>
      ))}
    </ul>
  );
}

export function SemDados({
  titulo = "Nenhum lançamento no período",
  texto,
  href = "/modulo-financeiro/gastos-recebimentos",
  acao = "Ir para Gastos e recebimentos",
}: {
  titulo?: string;
  texto: string;
  href?: string;
  acao?: string;
}) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
        <CircleAlert className="size-6" />
      </span>
      <h2 className="font-semibold">{titulo}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{texto}</p>
      <Link
        href={href}
        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-foreground/10 transition-colors hover:bg-muted"
      >
        {acao}
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

/** R$ 2,3 mil, para eixos e rótulos curtos. */
export const moedaCurta = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    maximumFractionDigits: 1,
  });

/**
 * Cores de entradas × saídas nas análises: azul (`--chart-1`) e laranja (`--highlight-strong`),
 * as mesmas da cascata da DRE. Sempre com legenda.
 */
export const CORES_FLUXO = {
  entradas: "var(--chart-1)",
  saidas: "var(--highlight-strong)",
};
