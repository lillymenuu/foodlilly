import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";
import { cn } from "cn";

/** Card de indicador no estilo TailAdmin: ícone em caixa cinza, rótulo, número e variação. */
export function Indicador({
  icone: Icone,
  rotulo,
  valor,
  detalhe,
  variacao,
}: {
  icone: LucideIcon;
  rotulo: string;
  valor: string;
  detalhe?: string;
  /** Fração (0,12 = +12%); null = sem base de comparação. */
  variacao?: number | null;
}) {
  const sobe = (variacao ?? 0) >= 0;
  return (
    <article className="flex flex-col rounded-2xl border bg-card p-5 md:p-6">
      <span className="flex size-12 items-center justify-center rounded-xl bg-muted text-foreground">
        <Icone className="size-6" strokeWidth={1.75} />
      </span>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{rotulo}</p>
          <p className="mt-2 truncate text-2xl font-bold tabular-nums">{valor}</p>
        </div>
        {variacao !== undefined && variacao !== null && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium tabular-nums",
              sobe ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            {sobe ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}
            {`${(Math.abs(variacao) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
          </span>
        )}
      </div>
      {detalhe && <p className="mt-1 text-xs text-muted-foreground">{detalhe}</p>}
    </article>
  );
}
