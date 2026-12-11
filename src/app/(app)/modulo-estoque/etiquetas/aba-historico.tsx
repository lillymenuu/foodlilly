"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { History, Printer, QrCode, Search } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CONSERVACAO, dataHoraCurta } from "@/lib/etiquetas";
import { normalizar, plural } from "@/lib/texto";

import { Paginacao, POR_PAGINA } from "../_comum/pecas";

import { ICONE_CONSERVACAO } from "./aba-nova";
import {
  caminhoRastreio,
  SITUACAO_VALIDADE,
  situacaoValidade,
  type EtiquetaEmitida,
  type SituacaoValidade,
} from "./tipos";

type Filtro = "todas" | SituacaoValidade;

export function AbaHistorico({
  historico,
  onReimprimir,
}: {
  historico: EtiquetaEmitida[];
  onReimprimir: (e: EtiquetaEmitida) => void;
}) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [pagina, setPagina] = useState(1);

  const comSituacao = useMemo(() => {
    const agora = new Date();
    return historico.map((e) => ({ e, situacao: situacaoValidade(new Date(e.validadeEm), agora) }));
  }, [historico]);

  const contagem = useMemo(() => {
    const c: Record<Filtro, number> = { todas: comSituacao.length, valida: 0, hoje: 0, vencida: 0 };
    for (const { situacao } of comSituacao) c[situacao]++;
    return c;
  }, [comSituacao]);

  const lista = useMemo(() => {
    const termo = normalizar(busca);
    return comSituacao.filter(
      ({ e, situacao }) =>
        (filtro === "todas" || situacao === filtro) &&
        (!termo || normalizar(`${e.nome} ${e.responsavel} ${e.lote ?? ""}`).includes(termo)),
    );
  }, [busca, filtro, comSituacao]);

  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas);
  const visiveis = lista.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);

  if (!historico.length) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <History className="size-6" />
        </span>
        <h2 className="font-semibold">Nenhuma etiqueta impressa ainda</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          Cada etiqueta de validade impressa aparece aqui, com quem fez e quando vence. TAGs de estoque não entram.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina(1);
            }}
            placeholder="Buscar por produto, responsável ou lote..."
            aria-label="Buscar no histórico"
            className="h-10 pl-9"
          />
        </div>
        <div role="radiogroup" aria-label="Situação" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:flex">
          {(
            [
              ["todas", "Todas"],
              ["valida", "Válidas"],
              ["hoje", "Vencem hoje"],
              ["vencida", "Vencidas"],
            ] as const
          ).map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={filtro === valor}
              onClick={() => {
                setFiltro(valor);
                setPagina(1);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                filtro === valor ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {rotulo}
              <span className="text-xs text-muted-foreground tabular-nums">{contagem[valor]}</span>
            </button>
          ))}
        </div>
      </section>

      {visiveis.length ? (
        <section className="overflow-hidden rounded-2xl border bg-card">
          <ul className="divide-y">
            {visiveis.map(({ e, situacao }) => {
              const Icone = ICONE_CONSERVACAO[e.conservacao];
              const selo = SITUACAO_VALIDADE[situacao];
              return (
                <li key={e.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icone className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold">{e.nome}</p>
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", selo.classe)}>
                          {selo.rotulo}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {CONSERVACAO[e.conservacao].rotulo} · Manip. {dataHoraCurta(new Date(e.manipuladoEm))} ·{" "}
                        {e.responsavel}
                        {e.lote ? ` · Lote ${e.lote}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:justify-end">
                    <div className="flex-1 text-sm sm:flex-none sm:text-right">
                      <p className="text-xs text-muted-foreground">Validade</p>
                      <p className="font-semibold tabular-nums">{dataHoraCurta(new Date(e.validadeEm))}</p>
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {plural(e.copias, "cópia", "cópias")}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-9"
                      aria-label={`Ver rastreio de ${e.nome}`}
                      title="Ver como abre pelo QR"
                      render={<Link href={caminhoRastreio(e.id)} />}
                    >
                      <QrCode />
                    </Button>
                    <Button variant="outline" className="h-9" onClick={() => onReimprimir(e)}>
                      <Printer data-icon="inline-start" />
                      Reimprimir
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Nenhuma etiqueta encontrada.
        </p>
      )}

      {paginas > 1 && (
        <Paginacao
          pagina={atual}
          total={paginas}
          inicio={(atual - 1) * POR_PAGINA + 1}
          fim={Math.min(atual * POR_PAGINA, lista.length)}
          itens={lista.length}
          onPagina={setPagina}
        />
      )}
    </div>
  );
}
