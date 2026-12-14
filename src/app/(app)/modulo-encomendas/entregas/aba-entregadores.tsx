"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { Bike, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalExcluir, ModalFormulario } from "@/components/cadastro";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { mascaraTelefone } from "@/lib/cadastro";
import { formatarMoeda, mascaraMoeda, paraNumero, paraTexto } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { MODOS_ENTREGADOR, textoPagamento, type Entregador, type ModoEntregador } from "../_comum/entregas";
import { classeTextarea } from "../_comum/modal-cliente";
import { linkWhatsapp, pendenteDeEntrega, type Encomenda } from "../_comum/tipos";
import { excluirEntregador, mudarAtivoEntregador, salvarEntregador } from "./actions";
import { Selo } from "./pecas";

type Modal = { tipo: "novo" } | { tipo: "editar"; e: Entregador } | { tipo: "excluir"; e: Entregador } | null;

export function AbaEntregadores({ entregadores, encomendas }: { entregadores: Entregador[]; encomendas: Encomenda[] }) {
  const [modal, setModal] = useState<Modal>(null);
  useLayoutEffect(() => () => setModal(null), []);
  const ativos = entregadores.filter((e) => e.ativo).length;
  const pendentes = (id: string) => encomendas.filter((x) => x.entregadorId === id && pendenteDeEntrega(x)).length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <strong className="text-foreground">{plural(ativos, "ativo", "ativos")}</strong>
          {entregadores.length > ativos ? ` · ${entregadores.length - ativos} inativo${entregadores.length - ativos === 1 ? "" : "s"}` : ""}
        </p>
        <Button variant="highlight" size="lg" className="h-11" onClick={() => setModal({ tipo: "novo" })}>
          <Plus data-icon="inline-start" />
          Novo entregador
        </Button>
      </div>

      {entregadores.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-12 text-center ring-1 ring-foreground/10">
          <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
            <Bike className="size-6" />
          </span>
          <p className="font-medium">Nenhum entregador cadastrado</p>
          <p className="max-w-sm text-sm text-muted-foreground">Cadastre quem faz as entregas e como você paga: por entrega, por bairro ou diária.</p>
          <Button variant="highlight" onClick={() => setModal({ tipo: "novo" })}>
            <Plus data-icon="inline-start" />
            Cadastrar entregador
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {entregadores.map((e) => (
            <CardEntregador
              key={e.id}
              e={e}
              pendentes={pendentes(e.id)}
              onEditar={() => setModal({ tipo: "editar", e })}
              onExcluir={() => setModal({ tipo: "excluir", e })}
            />
          ))}
        </div>
      )}

      {(modal?.tipo === "novo" || modal?.tipo === "editar") && (
        <ModalEntregador entregador={modal.tipo === "editar" ? modal.e : undefined} onFechar={() => setModal(null)} />
      )}
      {modal?.tipo === "excluir" && (
        <ModalExcluir
          item="entregador"
          nome={modal.e.nome}
          consequencia="As encomendas dele ficam sem entregador. As entregas avulsas e os acertos dele também são excluídos."
          detalhes={[
            { rotulo: "Pagamento", valor: textoPagamento(modal.e, formatarMoeda) },
            { rotulo: "Entregas pendentes", valor: String(pendentes(modal.e.id)) },
          ]}
          excluir={() => excluirEntregador(modal.e.id)}
          onFechar={() => setModal(null)}
          onConcluido={(t, d) => {
            notificar.sucesso(t, d);
            setModal(null);
          }}
        />
      )}
    </>
  );
}

function CardEntregador({ e, pendentes, onEditar, onExcluir }: { e: Entregador; pendentes: number; onEditar: () => void; onExcluir: () => void }) {
  const [salvando, iniciar] = useTransition();
  const [ativo, setAtivo] = useState<boolean | null>(null);
  const valorAtivo = ativo ?? e.ativo;
  const zap = linkWhatsapp(e.telefone);

  function mudar(v: boolean) {
    setAtivo(v);
    iniciar(async () => {
      const r = await mudarAtivoEntregador(e.id, v);
      if (!r.ok) notificar.erro("Não foi possível alterar", r.mensagem);
      setAtivo(null);
    });
  }

  return (
    <article className={cn("flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10", !valorAtivo && "opacity-70")}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Bike className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{e.nome}</p>
          <p className="text-xs text-muted-foreground">{MODOS_ENTREGADOR[e.modo].rotulo}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" aria-label={`Editar ${e.nome}`} onClick={onEditar} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
            <Pencil className="size-4" />
          </button>
          <button type="button" aria-label={`Excluir ${e.nome}`} onClick={onExcluir} className="flex size-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10">
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      <p className="text-sm font-medium">{textoPagamento(e, formatarMoeda)}</p>
      {e.observacao && <p className="line-clamp-2 text-xs text-muted-foreground">{e.observacao}</p>}
      <div className="mt-auto flex items-center gap-2 border-t pt-3">
        {zap ? (
          <a href={zap} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm text-primary hover:underline">
            <MessageCircle className="size-4" />
            {mascaraTelefone(e.telefone ?? "", "BR")}
          </a>
        ) : (
          <span className="text-sm text-muted-foreground">Sem telefone</span>
        )}
        {pendentes > 0 && <Selo className="bg-highlight-soft text-highlight-foreground">{plural(pendentes, "a entregar", "a entregar")}</Selo>}
        <label className="ml-auto flex items-center gap-2 text-sm">
          Ativo
          <Switch checked={valorAtivo} disabled={salvando} onCheckedChange={mudar} aria-label={`${e.nome} ativo`} />
        </label>
      </div>
    </article>
  );
}

const num = (t: string) => {
  const n = paraNumero(t);
  return n == null || Number.isNaN(n) ? 0 : n;
};

function ModalEntregador({ entregador: e, onFechar }: { entregador?: Entregador; onFechar: () => void }) {
  const [nome, setNome] = useState(e?.nome ?? "");
  const [telefone, setTelefone] = useState(mascaraTelefone(e?.telefone ?? "", "BR"));
  const [modo, setModo] = useState<ModoEntregador>(e?.modo ?? "fixo");
  const [valor, setValor] = useState(e?.valorEntrega ? paraTexto(e.valorEntrega, 2) : "");
  const [diaria, setDiaria] = useState(e?.diaria ? paraTexto(e.diaria, 2) : "");
  const [obs, setObs] = useState(e?.observacao ?? "");
  const [ativo, setAtivo] = useState(e?.ativo ?? true);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function enviar() {
    const er: Record<string, string> = {};
    if (!nome.trim()) er.nome = "Informe o nome.";
    if (!valor.trim()) er.valorEntrega = "Informe o valor (pode ser 0).";
    if (modo === "diaria" && !num(diaria)) er.diaria = "Informe a diária.";
    if (Object.keys(er).length) return setErros(er);
    iniciar(async () => {
      const r = await salvarEntregador(
        { nome, telefone, modo, valorEntrega: num(valor), diaria: num(diaria), observacao: obs, ativo },
        e?.id,
      );
      if (r.ok) {
        notificar.sucesso(e ? "Entregador atualizado" : "Entregador cadastrado", nome.trim());
        onFechar();
      } else {
        setErros(r.erros ?? {});
        setErro(r.mensagem);
      }
    });
  }

  return (
    <ModalFormulario
      editando={!!e}
      item="entregador"
      subtitulo={e?.nome}
      descricaoNovo="Quem faz as entregas e como você paga."
      salvando={salvando}
      erroGeral={erro}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CampoModal id="ent-nome" rotulo="Nome *" erro={erros.nome}>
        <Input id="ent-nome" value={nome} maxLength={80} aria-invalid={!!erros.nome} onChange={(ev) => (setNome(ev.target.value), setErros((x) => ({ ...x, nome: "" })))} className="h-10" />
      </CampoModal>
      <CampoModal id="ent-tel" rotulo="Telefone" erro={erros.telefone}>
        <Input id="ent-tel" inputMode="tel" value={telefone} placeholder="(00) 00000-0000" onChange={(ev) => setTelefone(mascaraTelefone(ev.target.value, "BR"))} className="h-10" />
      </CampoModal>
      <CampoModal id="ent-modo" rotulo="Como você paga">
        <div id="ent-modo" role="radiogroup" className="flex flex-col gap-2">
          {(Object.keys(MODOS_ENTREGADOR) as ModoEntregador[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={modo === m}
              onClick={() => setModo(m)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ring-1 transition-colors",
                modo === m ? "bg-primary-soft font-medium ring-primary" : "ring-foreground/15 hover:bg-muted",
              )}
            >
              <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full ring-1", modo === m ? "ring-primary" : "ring-foreground/30")}>
                {modo === m && <span className="size-2 rounded-full bg-primary" />}
              </span>
              {MODOS_ENTREGADOR[m].rotulo}
            </button>
          ))}
        </div>
      </CampoModal>
      <div className={cn("grid gap-4", modo === "diaria" && "grid-cols-2")}>
        {modo === "diaria" && (
          <CampoModal id="ent-diaria" rotulo="Diária (R$) *" erro={erros.diaria}>
            <Input id="ent-diaria" inputMode="numeric" value={diaria} placeholder="0,00" aria-invalid={!!erros.diaria} onChange={(ev) => (setDiaria(mascaraMoeda(ev.target.value)), setErros((x) => ({ ...x, diaria: "" })))} className="h-10" />
          </CampoModal>
        )}
        <CampoModal
          id="ent-valor"
          rotulo={modo === "bairro" ? "Valor padrão por entrega (R$) *" : "Valor por entrega (R$) *"}
          descricao={modo === "bairro" ? "Vale para bairro sem valor próprio. O valor de cada bairro fica em Taxas e bairros." : undefined}
          erro={erros.valorEntrega}
        >
          <Input id="ent-valor" inputMode="numeric" value={valor} placeholder="0,00" aria-invalid={!!erros.valorEntrega} onChange={(ev) => (setValor(mascaraMoeda(ev.target.value)), setErros((x) => ({ ...x, valorEntrega: "" })))} className="h-10" />
        </CampoModal>
      </div>
      <CampoModal id="ent-obs" rotulo="Observação">
        <textarea id="ent-obs" rows={2} value={obs} maxLength={300} placeholder="Ex.: só trabalha à noite, chave Pix..." onChange={(ev) => setObs(ev.target.value)} className={classeTextarea} />
      </CampoModal>
      <label className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
        <span>
          <span className="font-medium">Ativo</span>
          <span className="block text-xs text-muted-foreground">Inativos não aparecem para escolher nas encomendas.</span>
        </span>
        <Switch checked={ativo} onCheckedChange={setAtivo} />
      </label>
    </ModalFormulario>
  );
}
