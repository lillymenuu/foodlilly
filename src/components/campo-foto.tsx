"use client";

import { useRef, useState } from "react";
import { ImageOff, ImagePlus, LoaderCircle, RefreshCw, Trash } from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { reduzirFoto } from "@/lib/imagem";

type Resultado = { ok: true; url?: string } | { ok: false; mensagem: string };

/**
 * Foto de um cadastro (guardada no R2). Sem foto, o clique abre a escolha do
 * arquivo (no celular, também a câmera); com foto, um menu com Trocar e Remover.
 * A foto é reduzida no navegador e gravada na hora, sem depender do Salvar.
 */
export function CampoFoto({
  url,
  nome,
  ativo,
  bloqueio,
  onEnviar,
  onRemover,
  className,
}: {
  url: string | null;
  /** Nome do item, para o texto alternativo e os avisos. */
  nome: string;
  /** O envio de fotos está configurado (variáveis do R2). */
  ativo: boolean;
  /** Motivo para não aceitar foto agora (ex.: ficha ainda não salva). */
  bloqueio?: string;
  onEnviar: (dados: FormData) => Promise<Resultado>;
  onRemover: () => Promise<Resultado>;
  className?: string;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  // Foto escolhida agora (antes de a página trazer a nova); `undefined` = usar a da página.
  const [local, setLocal] = useState<{ de: string | null; url: string | null }>();
  const atual = local && local.de === url ? local.url : url;

  const motivo = !ativo
    ? "O envio de fotos ainda não foi configurado."
    : bloqueio;

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    setEnviando(true);
    try {
      let foto: Blob;
      try {
        foto = await reduzirFoto(arquivo);
      } catch {
        notificar.erro(
          "Não foi possível ler a imagem",
          "Tente outra foto, em JPG ou PNG.",
        );
        return;
      }
      const dados = new FormData();
      dados.set("foto", foto, foto.type === "image/webp" ? "foto.webp" : "foto.jpg");
      const r = await onEnviar(dados);
      if (!r.ok) return notificar.erro("Foto não enviada", r.mensagem);
      setLocal({ de: url, url: r.url ?? URL.createObjectURL(foto) });
      notificar.sucesso("Foto salva", nome);
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  function remover() {
    notificar.confirmar({
      id: "remover-foto",
      mensagem: "Remover a foto?",
      descricao: nome,
      confirmar: "Remover",
      cancelar: "Cancelar",
      aoConfirmar: async () => {
        setEnviando(true);
        const r = await onRemover();
        setEnviando(false);
        if (!r.ok) return notificar.erro("Foto não removida", r.mensagem);
        setLocal({ de: url, url: null });
        notificar.sucesso("Foto removida", nome);
      },
    });
  }

  const caixa = cn(
    "group relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
    className,
  );
  const carregando = enviando && (
    <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
      <LoaderCircle className="size-6 animate-spin" />
      <span className="sr-only">Enviando foto</span>
    </span>
  );

  return (
    <>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => escolher(e.target.files?.[0])}
      />
      {atual ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={enviando}
            className={cn(caixa, "bg-muted")}
            aria-label={`Foto de ${nome}: trocar ou remover`}
            title="Trocar ou remover a foto"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- foto do R2, já reduzida */}
            <img src={atual} alt={`Foto de ${nome}`} className="size-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/50 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <RefreshCw className="size-3" />
              Trocar
            </span>
            {carregando}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              disabled={Boolean(motivo)}
              onClick={() => entrada.current?.click()}
            >
              <RefreshCw />
              Trocar foto
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={remover}>
              <Trash />
              Remover foto
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button
          type="button"
          disabled={Boolean(motivo) || enviando}
          onClick={() => entrada.current?.click()}
          title={motivo ?? "Adicionar foto"}
          className={cn(
            caixa,
            "flex-col gap-1 border-2 border-dashed border-border bg-muted/50 p-2 text-center text-muted-foreground ring-0 transition-colors enabled:hover:border-highlight enabled:hover:text-foreground disabled:cursor-not-allowed",
          )}
        >
          {motivo ? (
            <ImageOff className="size-5 shrink-0" />
          ) : (
            <ImagePlus className="size-6 shrink-0 text-highlight-strong" />
          )}
          <span className="text-[11px] leading-tight font-medium">
            {!ativo ? "Foto indisponível" : bloqueio ? "Foto após salvar" : "Adicionar foto"}
          </span>
          {carregando}
        </button>
      )}
    </>
  );
}
