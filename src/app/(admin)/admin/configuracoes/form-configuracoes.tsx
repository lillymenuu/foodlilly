"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, LoaderCircle, MessageCircle, QrCode, Settings } from "lucide-react";
import { cn } from "cn";

import { CampoModal } from "@/components/cadastro";
import { Aviso } from "@/components/formulario";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { salvarConfiguracoes } from "../actions";

export const TIPOS_PIX = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  telefone: "Telefone",
  aleatoria: "Chave aleatória",
} as const;
type TipoPix = keyof typeof TIPOS_PIX;

type Valores = {
  pixTipo: TipoPix | null;
  pixChave: string;
  pixRecebedor: string;
  whatsapp: string;
};

export function FormConfiguracoes({ inicial }: { inicial: Valores }) {
  const [v, setV] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const alterado = JSON.stringify(v) !== JSON.stringify(salvo);
  const muda = <K extends keyof Valores>(k: K, valor: Valores[K]) => setV((x) => ({ ...x, [k]: valor }));

  function enviar() {
    if (v.pixChave.trim() && !v.pixTipo) return setErro("Escolha o tipo da chave Pix.");
    setErro(undefined);
    iniciar(async () => {
      const r = await salvarConfiguracoes(v);
      if (!r.ok) return setErro(r.mensagem);
      setSalvo(v);
      notificar.sucesso("Configurações salvas", "A tela de Assinatura dos clientes já mostra os dados novos.");
    });
  }

  return (
    <>
      <section className="flex items-start gap-4 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
          <Settings className="size-6" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Pix e WhatsApp</h1>
          <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/75">
            Dados mostrados na tela de Assinatura: o cliente copia a chave, paga pelo banco e envia o comprovante pelo WhatsApp.
          </p>
        </div>
      </section>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!salvando && alterado) enviar();
        }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <section className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <QrCode className="size-4 text-highlight-strong" />
            Chave Pix
          </h2>
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Tipo da chave</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TIPOS_PIX) as TipoPix[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={v.pixTipo === t}
                  onClick={() => muda("pixTipo", t)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    v.pixTipo === t ? "bg-primary text-primary-foreground ring-primary" : "ring-foreground/15 hover:bg-muted",
                  )}
                >
                  {TIPOS_PIX[t]}
                </button>
              ))}
            </div>
          </fieldset>
          <CampoModal id="cfg-chave" rotulo="Chave" descricao="Exatamente como está cadastrada no seu banco.">
            <Input
              id="cfg-chave"
              value={v.pixChave}
              maxLength={120}
              onChange={(e) => muda("pixChave", e.target.value)}
              className="h-10"
            />
          </CampoModal>
          <CampoModal
            id="cfg-recebedor"
            rotulo="Nome de quem recebe"
            descricao="O cliente confere este nome no app do banco antes de pagar."
          >
            <Input
              id="cfg-recebedor"
              value={v.pixRecebedor}
              maxLength={120}
              onChange={(e) => muda("pixRecebedor", e.target.value)}
              className="h-10"
            />
          </CampoModal>
        </section>

        <section className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <MessageCircle className="size-4 text-highlight-strong" />
            WhatsApp para comprovantes
          </h2>
          <CampoModal id="cfg-zap" rotulo="Número com DDI e DDD" descricao="Ex.: 55 11 91234-5678. O botão da Assinatura abre a conversa já com a mensagem pronta.">
            <Input
              id="cfg-zap"
              inputMode="tel"
              value={v.whatsapp}
              maxLength={20}
              onChange={(e) => muda("whatsapp", e.target.value.replace(/[^\d\s()+-]/g, ""))}
              className="h-10"
            />
          </CampoModal>
          <Link
            href="/assinatura"
            target="_blank"
            className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary hover:underline"
          >
            Ver a tela de Assinatura
            <ExternalLink className="size-3.5" />
          </Link>
          <div className="mt-auto flex justify-end">
            <Button type="submit" size="lg" disabled={!alterado || salvando} className="h-11 w-full sm:w-auto sm:px-8">
              {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </section>
      </form>
    </>
  );
}
