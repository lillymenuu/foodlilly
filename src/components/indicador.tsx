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
    <article className="flex flex-col min-w-0 rounded-2xl border bg-card p-4 sm:p-5 md:p-6">
      <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground sm:size-12">
        <Icone className="size-5 sm:size-6" strokeWidth={1.75} />
      </span>
      <div className="mt-4 flex flex-wrap sm:mt-5 items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{rotulo}</p>
          <p className="mt-1.5 truncate text-lg font-bold tabular-nums sm:mt-2 sm:text-2xl">{valor}</p>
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
