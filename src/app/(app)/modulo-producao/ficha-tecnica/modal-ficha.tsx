"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  ChefHat,
  CircleAlert,
  CircleCheck,
  Minus,
  Pencil,
  Plus,
  Printer,
  X,
} from "lucide-react";
import { cn } from "cn";

import {
  removerFotoFicha,
  salvarFotoFicha,
} from "@/app/(app)/modulo-precificacao/receitas/actions";
import { BASE } from "@/app/(app)/modulo-precificacao/receitas/tipos";
import { CampoFoto } from "@/components/campo-foto";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { imprimirElemento } from "@/lib/imprimir";
import { paraNumero } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { CSS_IMPRESSAO, PaginasImpressao } from "./folha";
import {
  formatarNumero,
  montarFichasDaFolha,
  PENDENCIAS,
  type FichaProducao,
  type OpcoesImpressao,
} from "./tipos";

/** Largura da folha A4 em px (210 mm a 96 dpi), para encaixar a prévia. */
const LARGURA_FOLHA = 794;
const LOTES_MAX = 100;

export function ModalFichaProducao({
  escolhidas,
  todas,
  negocio,
  fotosAtivas,
  onFechar,
}: {
  escolhidas: FichaProducao[];
  todas: FichaProducao[];
  negocio: string;
  fotosAtivas: boolean;
  onFechar: () => void;
}) {
  const [opcoes, setOpcoes] = useState<OpcoesImpressao>({
    lotes: 1,
    comReceitas: false,
    porFolha: 2,
  });
  const [textoLotes, setTextoLotes] = useState("1");
  const [imprimindo, setImprimindo] = useState(false);
  const paginas = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  // Encaixa a folha na largura da prévia (ref de função: o modal monta o conteúdo depois).
  const area = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const medir = () =>
      setZoom(Math.max(0.2, Math.min(1, (el.clientWidth - 32) / LARGURA_FOLHA)));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const unica = escolhidas.length === 1 ? escolhidas[0] : null;
  // Fichas atualizadas (ex.: foto nova) vêm de `todas`.
  const atual = unica ? (todas.find((f) => f.id === unica.id) ?? unica) : null;
  const lista = escolhidas.map((e) => todas.find((f) => f.id === e.id) ?? e);
  const temReceitas = lista.some((f) => f.itens.some((i) => i.fichaId));
  const fichas = montarFichasDaFolha(lista, todas, opcoes);

  function mudarLotes(valor: number) {
    const v = Math.min(LOTES_MAX, Math.max(0.5, Math.round(valor * 100) / 100));
    setOpcoes((o) => ({ ...o, lotes: v }));
    setTextoLotes(formatarNumero(v));
  }

  async function imprimir() {
    if (!paginas.current) return;
    setImprimindo(true);
    try {
      await imprimirElemento(
        paginas.current,
        atual ? `Ficha de produção - ${atual.nome}` : "Fichas de produção",
        CSS_IMPRESSAO,
      );
    } finally {
      setImprimindo(false);
    }
  }

  const botaoImprimir = (
    <Button
      variant="highlight"
      size="lg"
      className="h-11 w-full"
      onClick={imprimir}
      disabled={imprimindo}
    >
      <Printer data-icon="inline-start" />
      Imprimir / Salvar PDF
    </Button>
  );

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl"
      >
        <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <ChefHat className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-semibold">Ficha de produção</DialogTitle>
            <DialogDescription className="truncate text-xs text-muted-foreground">
              {atual
                ? atual.nome
                : plural(escolhidas.length, "ficha escolhida", "fichas escolhidas")}
            </DialogDescription>
          </div>
          <DialogClose
            render={<Button variant="ghost" size="icon" aria-label="Fechar" />}
          >
            <X />
          </DialogClose>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-y-auto lg:grid-cols-[19rem_minmax(0,1fr)] lg:overflow-hidden">
          {/* Opções */}
          <aside className="flex flex-col gap-5 border-b p-4 sm:p-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
            {atual && (
              <div className="flex items-center gap-4">
                <CampoFoto
                  url={atual.foto}
                  nome={atual.nome}
                  ativo={fotosAtivas}
                  onEnviar={(dados) => salvarFotoFicha(atual.id, dados)}
                  onRemover={() => removerFotoFicha(atual.id)}
                  className="size-24"
                />
                <p className="text-xs text-muted-foreground">
                  A foto sai no canto da ficha e ajuda a equipe a conferir o
                  resultado. Ela também aparece na ficha técnica.
                </p>
              </div>
            )}

            {atual && (
              <div className="flex flex-col gap-2">
                {atual.pendencias.filter((p) => p !== "foto").length ? (
                  <ul className="flex flex-col gap-1.5 rounded-xl bg-highlight-soft/60 p-3 text-xs text-highlight-foreground">
                    {atual.pendencias
                      .filter((p) => p !== "foto")
                      .map((p) => (
                        <li key={p} className="flex items-center gap-1.5">
                          <CircleAlert className="size-3.5 shrink-0" />
                          {PENDENCIAS[p]}
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-1.5 rounded-xl bg-success/10 p-3 text-xs font-medium text-success">
                    <CircleCheck className="size-3.5 shrink-0" />
                    Ficha técnica completa
                  </p>
                )}
                <Button
                  variant="outline"
                  render={<Link href={`${BASE}/ficha/${atual.id}`} />}
                >
                  <Pencil data-icon="inline-start" />
                  Editar ficha técnica
                </Button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label htmlFor="lotes" className="text-sm font-medium">
                Quantas receitas produzir?
              </label>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="size-10"
                  onClick={() => mudarLotes(opcoes.lotes - 1)}
                  disabled={opcoes.lotes <= 0.5}
                  aria-label="Menos uma receita"
                >
                  <Minus />
                </Button>
                <input
                  id="lotes"
                  inputMode="decimal"
                  value={textoLotes}
                  onChange={(e) => {
                    setTextoLotes(e.target.value);
                    const v = paraNumero(e.target.value);
                    if (v && v > 0 && v <= LOTES_MAX)
                      setOpcoes((o) => ({ ...o, lotes: v }));
                  }}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => setTextoLotes(formatarNumero(opcoes.lotes))}
                  className="h-10 w-20 rounded-lg bg-muted/60 text-center font-semibold tabular-nums ring-1 ring-foreground/10 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="size-10"
                  onClick={() => mudarLotes(opcoes.lotes + 1)}
                  disabled={opcoes.lotes >= LOTES_MAX}
                  aria-label="Mais uma receita"
                >
                  <Plus />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {atual
                  ? `Rende ${formatarNumero(atual.rendimento * opcoes.lotes)} un. As quantidades da ficha são multiplicadas.`
                  : "Vale para todas as fichas escolhidas: as quantidades são multiplicadas."}
              </p>
            </div>

            {temReceitas && (
              <label className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-sm font-medium">
                    Incluir as receitas usadas
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Junta as fichas das massas e recheios, já na quantidade que
                    esta produção precisa.
                  </span>
                </span>
                <Switch
                  checked={opcoes.comReceitas}
                  onCheckedChange={(v) =>
                    setOpcoes((o) => ({ ...o, comReceitas: v }))
                  }
                />
              </label>
            )}

            <div className="flex flex-col gap-2">
              <span id="por-folha" className="text-sm font-medium">
                Fichas por folha A4
              </span>
              <div
                role="radiogroup"
                aria-labelledby="por-folha"
                className="grid grid-cols-2 rounded-xl bg-muted p-1"
              >
                {([2, 1] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={opcoes.porFolha === n}
                    onClick={() => setOpcoes((o) => ({ ...o, porFolha: n }))}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      opcoes.porFolha === n
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {n === 2 ? "2 por folha" : "1 por folha"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {opcoes.porFolha === 2
                  ? "Meia folha para cada ficha, com linha de corte. A que não couber na metade ocupa a folha inteira."
                  : "Uma ficha por folha, com letra e foto maiores."}
              </p>
            </div>

            <div className="mt-auto hidden lg:block">{botaoImprimir}</div>
          </aside>

          {/* Prévia */}
          <div
            ref={area}
            className="min-w-0 bg-muted/70 py-4 lg:overflow-y-auto"
            aria-label="Prévia da impressão"
          >
            <div style={{ zoom }} className="flex justify-center">
              <PaginasImpressao
                // Opções novas: mede de novo o que cabe na metade da folha.
                key={JSON.stringify([opcoes, fichas.map((f) => f.ficha.id + f.ficha.atualizadoEm + f.ficha.foto)])}
                ref={paginas}
                fichas={fichas}
                porFolha={opcoes.porFolha}
                negocio={negocio}
              />
            </div>
          </div>
        </div>

        <div className="border-t bg-muted p-3 lg:hidden">{botaoImprimir}</div>
      </DialogContent>
    </Dialog>
  );
}
