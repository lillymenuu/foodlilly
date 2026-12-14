"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardList, LoaderCircle, Printer, Receipt, ScrollText } from "lucide-react";
import QRCode from "qrcode";
import { cn } from "cn";

import { ModalCabecalho } from "@/components/modal-cabecalho";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { imprimirElemento } from "@/lib/imprimir";
import { formatarMoeda } from "@/lib/numero-br";

import { dataBr, PRODUCAO, TIPOS_ENTREGA, type Encomenda } from "./tipos";

/** A4 (impressora comum) ou bobina de cupom térmica (pelo driver da impressora). */
// Chaves com letra: chaves numéricas mudariam a ordem dos botões.
export type FormatoOrdem = "a4" | "c58" | "c80";
const FORMATOS: Record<FormatoOrdem, { rotulo: string; icone: typeof Printer; mm: number | null; css: string }> = {
  a4: { rotulo: "A4", icone: ScrollText, mm: null, css: "@page{size:A4;margin:12mm}body{padding:0}" },
  c58: { rotulo: "Cupom 58 mm", icone: Receipt, mm: 58, css: "@page{size:58mm auto;margin:0}body{padding:0}" },
  c80: { rotulo: "Cupom 80 mm", icone: Receipt, mm: 80, css: "@page{size:80mm auto;margin:0}body{padding:0}" },
};
const CHAVE = "foodlilly:ordem-formato";

/** Endereço que o QR abre: a ordem com os botões de produção. */
export const urlOrdem = (origem: string, id: string) => `${origem}/modulo-encomendas/pedidos/ordem/${id}`;

/** QR em SVG (quadrados escuros), sem depender de imagem externa. */
function Qr({ texto, className }: { texto: string; className?: string }) {
  const { modules } = QRCode.create(texto, { errorCorrectionLevel: "M" });
  const n = modules.size;
  let d = "";
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (modules.get(l, c)) d += `M${c + 1} ${l + 1}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${n + 2} ${n + 2}`} className={className} shapeRendering="crispEdges" role="img" aria-label="QR Code da ordem">
      <rect width={n + 2} height={n + 2} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

const classeRotulo = (cupom: boolean) =>
  cn("font-semibold tracking-wide uppercase", cupom ? "text-[9px] text-black" : "text-[11px] text-muted-foreground");

function Campo({ r, v, cupom }: { r: string; v: string; cupom: boolean }) {
  return (
    <div className="min-w-0">
      <p className={classeRotulo(cupom)}>{r}</p>
      <p className={cn("font-semibold", cupom ? "text-[11px]" : "text-base")}>{v}</p>
    </div>
  );
}

/** A ordem de produção (mesma marcação na tela e na impressão). */
export function OrdemProducao({ e, formato, url }: { e: Encomenda; formato: FormatoOrdem; url?: string }) {
  const cupom = formato !== "a4";
  const saldo = Math.max(0, e.total - e.valorRecebido);
  const rotulo = classeRotulo(cupom);
  return (
    <div
      className={cn("bg-white text-black", cupom ? "p-[3mm] font-sans leading-tight" : "w-full p-6")}
      style={cupom ? { width: `${FORMATOS[formato].mm}mm` } : undefined}
    >
      <div className={cn("flex items-start justify-between gap-3", cupom && "flex-col items-center text-center")}>
        <div className={cn("min-w-0", cupom && "w-full")}>
          <p className={rotulo}>Ordem de produção</p>
          <p className={cn("font-bold tabular-nums", cupom ? "text-2xl" : "text-4xl")}>#{e.numero}</p>
          <p className={cn("font-semibold", cupom ? "text-sm" : "text-xl")}>{e.clienteNome ?? "Sem cliente"}</p>
        </div>
        {url && (
          <div className="flex shrink-0 flex-col items-center gap-0.5">
            <Qr texto={url} className={cupom ? "size-[26mm]" : "size-28"} />
            <span className="font-mono text-[9px] text-black/60">{e.id.slice(0, 8)}</span>
          </div>
        )}
      </div>

      <hr className={cn("border-black/15", cupom ? "my-2 border-dashed border-black" : "my-4")} />
      <div className={cn("grid gap-3", cupom ? "grid-cols-2 gap-2" : "grid-cols-2")}>
        <Campo cupom={cupom} r="Pedido" v={dataBr(e.dataPedido)} />
        <Campo cupom={cupom} r="Entrega" v={`${dataBr(e.dataEntrega)}${e.horaEntrega ? ` · ${e.horaEntrega}` : ""}`} />
        <Campo cupom={cupom} r="Tipo" v={e.tipoEntrega ? TIPOS_ENTREGA[e.tipoEntrega] : "Não definido"} />
        <Campo cupom={cupom} r="Produção" v={PRODUCAO[e.producao].rotulo} />
      </div>
      {e.tipoEntrega === "entrega" && e.endereco && (
        <div className="mt-3">
          <p className={rotulo}>Endereço</p>
          <p className={cupom ? "text-[11px]" : "text-sm"}>{e.endereco}</p>
        </div>
      )}

      <hr className={cn("border-black/15", cupom ? "my-2 border-dashed border-black" : "my-4")} />
      <p className={cn("font-bold", cupom ? "text-xs" : "text-base")}>Itens</p>
      <ul className={cn("mt-1 flex flex-col", cupom ? "text-[11px]" : "divide-y divide-black/10 text-[15px]")}>
        {e.itens.map((i, k) => (
          <li key={k} className={cn("flex items-start justify-between gap-3", cupom ? "py-0.5" : "py-2")}>
            <span className="min-w-0">{i.nome}</span>
            <strong className="shrink-0 tabular-nums">{i.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}×</strong>
          </li>
        ))}
      </ul>

      {e.obsCliente && (
        <div className="mt-3">
          <p className={rotulo}>Observações do cliente</p>
          <p className={cn("whitespace-pre-line", cupom ? "text-[11px]" : "text-sm")}>{e.obsCliente}</p>
        </div>
      )}
      {e.obsInterna && (
        <div className="mt-3">
          <p className={rotulo}>Observações da equipe</p>
          <p className={cn("whitespace-pre-line", cupom ? "text-[11px]" : "text-sm")}>{e.obsInterna}</p>
        </div>
      )}

      <hr className={cn("border-black/15", cupom ? "my-2 border-dashed border-black" : "my-4")} />
      <div className="grid grid-cols-3 gap-2">
        <Campo cupom={cupom} r="Total" v={formatarMoeda(e.total)} />
        <Campo cupom={cupom} r="Recebido" v={formatarMoeda(e.valorRecebido)} />
        <Campo cupom={cupom} r="Saldo" v={formatarMoeda(saldo)} />
      </div>
    </div>
  );
}

export function ModalOrdemProducao({ encomenda: e, onFechar }: { encomenda: Encomenda; onFechar: () => void }) {
  const [formato, setFormato] = useState<FormatoOrdem>("a4");
  const [url, setUrl] = useState<string>();
  const [imprimindo, setImprimindo] = useState(false);
  const folha = useRef<HTMLDivElement>(null);

  // Formato lembrado no aparelho; o endereço do QR depende do site aberto.
  useEffect(() => {
    const salvo = localStorage.getItem(CHAVE);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o navegador só depois de montar
    if (salvo === "a4" || salvo === "c58" || salvo === "c80") setFormato(salvo);
    setUrl(urlOrdem(window.location.origin, e.id));
  }, [e.id]);

  function escolher(f: FormatoOrdem) {
    setFormato(f);
    localStorage.setItem(CHAVE, f);
  }

  async function imprimir() {
    const el = folha.current?.firstElementChild as HTMLElement | null;
    if (!el) return;
    setImprimindo(true);
    await imprimirElemento(el, `Ordem de produção #${e.numero}`, FORMATOS[formato].css);
    setImprimindo(false);
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <ModalCabecalho tipo="editar" icone={ClipboardList} titulo="Ordem de produção" descricao={`Encomenda #${e.numero}${e.clienteNome ? ` · ${e.clienteNome}` : ""}`} />
        <div className="flex flex-wrap items-center gap-2 border-b bg-muted/60 px-5 py-3 sm:px-6">
          <div role="radiogroup" aria-label="Formato" className="flex flex-wrap gap-1.5">
            {(Object.keys(FORMATOS) as FormatoOrdem[]).map((f) => {
              const { rotulo, icone: Icone } = FORMATOS[f];
              return (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={formato === f}
                  onClick={() => escolher(f)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors",
                    formato === f ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/15 hover:bg-muted",
                  )}
                >
                  <Icone className="size-4" />
                  {rotulo}
                </button>
              );
            })}
          </div>
          <Button className="ml-auto" disabled={imprimindo} onClick={imprimir}>
            {imprimindo ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Printer data-icon="inline-start" />}
            Imprimir
          </Button>
        </div>
        <div className="flex justify-center overflow-x-auto bg-muted/40 p-4 sm:p-6">
          <div ref={folha} className={cn("rounded-xl shadow-sm ring-1 ring-foreground/10", formato === "a4" ? "w-full" : "w-fit")}>
            <OrdemProducao e={e} formato={formato} url={url} />
          </div>
        </div>
        {formato !== "a4" && (
          <p className="px-5 pb-4 text-xs text-muted-foreground sm:px-6">
            Na impressora térmica, escolha o papel de {FORMATOS[formato].mm} mm no diálogo de impressão (pelo driver dela).
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
