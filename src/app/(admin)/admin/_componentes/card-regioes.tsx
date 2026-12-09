import { MapPin } from "lucide-react";

import type { Regiao } from "../indicadores";

const pct = (f: number) =>
  `${(f * 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;

/** Clientes por estado (pelo DDD do telefone) ou país, com barra de participação. */
export function CardRegioes({
  regioes,
  total,
}: {
  regioes: Regiao[];
  total: number;
}) {
  return (
    <section className="flex flex-col rounded-2xl bg-card ring-1 ring-foreground/10">
      <div className="flex items-start gap-3 p-5 pb-3 sm:px-6">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <MapPin className="size-4.5" />
        </span>
        <div>
          <h2 className="font-semibold">Clientes por estado</h2>
          <p className="text-sm text-muted-foreground">
            Pelo DDD do telefone; de fora do Brasil, pelo país
          </p>
        </div>
      </div>
      {regioes.length === 0 ? (
        <p className="px-5 pb-6 text-sm text-muted-foreground sm:px-6">
          Nenhum cliente ainda.
        </p>
      ) : (
        <ul className="flex flex-1 flex-col gap-4 px-5 pt-2 pb-6 sm:px-6">
          {regioes.map((r) => (
            <li
              key={r.chave}
              className="flex items-center gap-3"
              title={`${r.nome}: ${r.clientes} de ${total} cliente(s)`}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground ring-1 ring-foreground/10">
                {r.sigla}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">{r.nome}</p>
                  <p className="shrink-0 text-sm tabular-nums">
                    <span className="font-semibold">{pct(r.fracao)}</span>
                    <span className="text-muted-foreground">
                      {" · "}
                      {r.clientes.toLocaleString("pt-BR")}
                    </span>
                  </p>
                </div>
                <div
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-soft"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(r.fracao * 100)}
                  aria-label={`${r.nome}: ${pct(r.fracao)} dos clientes`}
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(r.fracao * 100, 2)}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
