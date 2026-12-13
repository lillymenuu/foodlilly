"use client";

import { useState, useTransition } from "react";
import { CalendarHeart, Plus, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalFormulario } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Input } from "@/components/ui/input";
import { mascaraTelefone } from "@/lib/cadastro";

import { salvarCliente, type DadosCliente } from "./actions";
import { LIMITES, RESTRICOES_SUGERIDAS, SABORES_SUGERIDOS, type Cliente } from "./tipos";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const classeTextarea =
  "w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type DataTexto = { descricao: string; dia: string; mes: string; ano: string };

/** Cadastro e edição de cliente (também aberto por cima da encomenda). */
export function ModalCliente({
  cliente,
  nomeInicial,
  onFechar,
  onSalvo,
}: {
  cliente?: Cliente;
  /** Nome já digitado (ex.: na busca da encomenda). */
  nomeInicial?: string;
  onFechar: () => void;
  onSalvo: (id: string, nome: string) => void;
}) {
  const [d, setD] = useState({
    nome: cliente?.nome ?? nomeInicial ?? "",
    whatsapp: mascaraTelefone(cliente?.whatsapp ?? "", "BR"),
    instagram: cliente?.instagram ? `@${cliente.instagram}` : "",
    empresa: cliente?.empresa ?? "",
    telefone: mascaraTelefone(cliente?.telefone ?? "", "BR"),
    email: cliente?.email ?? "",
    endereco: cliente?.endereco ?? "",
    entregaPreferida: cliente?.entregaPreferida ?? "",
    observacoes: cliente?.observacoes ?? "",
  });
  const [datas, setDatas] = useState<DataTexto[]>(
    (cliente?.datas ?? []).map((x) => ({ descricao: x.descricao, dia: String(x.dia), mes: String(x.mes), ano: x.ano ? String(x.ano) : "" })),
  );
  const [sabores, setSabores] = useState<string[]>(cliente?.sabores ?? []);
  const [restricoes, setRestricoes] = useState<string[]>(cliente?.restricoes ?? []);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const muda = (k: keyof typeof d, v: string) => {
    setD((x) => ({ ...x, [k]: v }));
    setErros((e) => ({ ...e, [k]: "" }));
  };

  function enviar() {
    const e: Record<string, string> = {};
    if (!d.nome.trim()) e.nome = "Informe o nome.";
    const datasOk = datas.filter((x) => x.descricao.trim() || x.dia || x.mes);
    datasOk.forEach((x, i) => {
      const dia = +x.dia;
      const mes = +x.mes;
      if (!x.descricao.trim() || !(dia >= 1 && dia <= 31) || !(mes >= 1 && mes <= 12)) e[`data-${i}`] = "Preencha a descrição, o dia e o mês.";
      if (x.ano && !(+x.ano >= 1900 && +x.ano <= 2100)) e[`data-${i}`] = "Ano inválido.";
    });
    if (Object.keys(e).length) return setErros(e);
    const dados: DadosCliente = {
      ...d,
      entregaPreferida: d.entregaPreferida as DadosCliente["entregaPreferida"],
      datas: datasOk.map((x) => ({ descricao: x.descricao.trim(), dia: +x.dia, mes: +x.mes, ano: x.ano ? +x.ano : null })),
      sabores,
      restricoes,
    };
    iniciar(async () => {
      const r = await salvarCliente(dados, cliente?.id);
      if (r.ok && r.id) onSalvo(r.id, r.nome ?? d.nome);
      else if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
      }
    });
  }

  return (
    <ModalFormulario
      editando={!!cliente}
      item="cliente"
      subtitulo={cliente?.nome}
      largo
      descricaoNovo="Contato, preferências e datas importantes."
      salvando={salvando}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CampoModal id="cli-nome" rotulo="Nome *" erro={erros.nome}>
        <Input id="cli-nome" value={d.nome} maxLength={LIMITES.nome} placeholder="Ex.: Maria Silva" aria-invalid={!!erros.nome} onChange={(e) => muda("nome", e.target.value)} className="h-10" />
      </CampoModal>
      <CampoModal id="cli-zap" rotulo="WhatsApp" erro={erros.whatsapp}>
        <Input id="cli-zap" inputMode="tel" value={d.whatsapp} placeholder="(11) 99999-9999" aria-invalid={!!erros.whatsapp} onChange={(e) => muda("whatsapp", mascaraTelefone(e.target.value, "BR"))} className="h-10" />
      </CampoModal>
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoModal id="cli-insta" rotulo="Instagram">
          <Input id="cli-insta" value={d.instagram} maxLength={60} placeholder="@maria" onChange={(e) => muda("instagram", e.target.value.replace(/\s/g, ""))} className="h-10" />
        </CampoModal>
        <CampoModal id="cli-empresa" rotulo="Empresa">
          <Input id="cli-empresa" value={d.empresa} maxLength={LIMITES.texto} placeholder="Opcional" onChange={(e) => muda("empresa", e.target.value)} className="h-10" />
        </CampoModal>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoModal id="cli-tel" rotulo="Telefone fixo" erro={erros.telefone}>
          <Input id="cli-tel" inputMode="tel" value={d.telefone} placeholder="Opcional" aria-invalid={!!erros.telefone} onChange={(e) => muda("telefone", mascaraTelefone(e.target.value, "BR"))} className="h-10" />
        </CampoModal>
        <CampoModal id="cli-email" rotulo="E-mail" erro={erros.email}>
          <Input id="cli-email" type="email" value={d.email} maxLength={120} placeholder="maria@email.com" aria-invalid={!!erros.email} onChange={(e) => muda("email", e.target.value)} className="h-10" />
        </CampoModal>
      </div>
      <CampoModal id="cli-end" rotulo="Endereço" descricao="Vem preenchido nas encomendas com entrega.">
        <Input id="cli-end" value={d.endereco} maxLength={300} placeholder="Ex.: Rua das Flores, 123 · Centro" onChange={(e) => muda("endereco", e.target.value)} className="h-10" />
      </CampoModal>

      {/* Datas importantes */}
      <fieldset className="flex flex-col gap-3 border-t pt-5">
        <legend className="sr-only">Datas importantes</legend>
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <CalendarHeart className="size-4 text-highlight-strong" />
            Datas importantes
          </p>
          <p className="text-xs text-muted-foreground">
            Aniversários e datas da família. Aparecem no Painel para você lembrar de oferecer no dia certo.
          </p>
        </div>
        {datas.map((x, i) => (
          <div key={i} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Input aria-label="Descrição da data" value={x.descricao} maxLength={60} placeholder="Ex.: Aniversário do filho" onChange={(e) => setDatas((l) => l.map((y, j) => (j === i ? { ...y, descricao: e.target.value } : y)))} className="h-10 min-w-0 flex-1" />
              <button type="button" aria-label="Remover data" onClick={() => setDatas((l) => l.filter((_, j) => j !== i))} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                <Trash2 className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-[4.5rem_1fr_5.5rem] gap-2 pr-11">
              <Input aria-label="Dia" inputMode="numeric" value={x.dia} placeholder="Dia" onChange={(e) => setDatas((l) => l.map((y, j) => (j === i ? { ...y, dia: e.target.value.replace(/\D/g, "").slice(0, 2) } : y)))} className="h-10 text-center" />
              <SelectNativo aria-label="Mês" value={x.mes} onChange={(e) => setDatas((l) => l.map((y, j) => (j === i ? { ...y, mes: e.target.value } : y)))}>
                <option value="">Selecione o mês</option>
                {MESES.map((m, k) => (
                  <option key={m} value={String(k + 1)}>
                    {m}
                  </option>
                ))}
              </SelectNativo>
              <Input aria-label="Ano (opcional)" inputMode="numeric" value={x.ano} placeholder="Ano" onChange={(e) => setDatas((l) => l.map((y, j) => (j === i ? { ...y, ano: e.target.value.replace(/\D/g, "").slice(0, 4) } : y)))} className="h-10 text-center" />
            </div>
            {erros[`data-${i}`] && <p className="text-xs text-destructive">{erros[`data-${i}`]}</p>}
          </div>
        ))}
        {datas.length < LIMITES.datas && (
          <button type="button" onClick={() => setDatas((l) => [...l, { descricao: "", dia: "", mes: "", ano: "" }])} className="flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-primary hover:bg-primary-soft">
            <Plus className="size-4" />
            Adicionar data
          </button>
        )}
      </fieldset>

      {/* Preferências */}
      <fieldset className="flex flex-col gap-4 border-t pt-5">
        <legend className="sr-only">Preferências</legend>
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-4 text-highlight-strong" />
            Preferências
          </p>
          <p className="text-xs text-muted-foreground">O que esse cliente gosta. Aparece ao montar a encomenda dele.</p>
        </div>
        <Etiquetas rotulo="Sabores favoritos" sugestoes={SABORES_SUGERIDOS} valor={sabores} onValor={setSabores} placeholder="Outro sabor" />
        <Etiquetas rotulo="Restrições" sugestoes={RESTRICOES_SUGERIDAS} valor={restricoes} onValor={setRestricoes} placeholder="Outra restrição" />
        <CampoModal id="cli-pref" rotulo="Entrega preferida">
          <SelectNativo id="cli-pref" value={d.entregaPreferida} onChange={(e) => muda("entregaPreferida", e.target.value)}>
            <option value="">Sem preferência</option>
            <option value="retirada">Retirada</option>
            <option value="entrega">Entrega</option>
          </SelectNativo>
        </CampoModal>
        <CampoModal id="cli-obs" rotulo="Observações">
          <textarea id="cli-obs" rows={3} value={d.observacoes} maxLength={LIMITES.observacao} placeholder="Ex.: prefere entrega à tarde, cliente antigo..." onChange={(e) => muda("observacoes", e.target.value)} className={classeTextarea} />
        </CampoModal>
      </fieldset>
    </ModalFormulario>
  );
}

/** Etiquetas de escolha (sugeridas + digitadas). */
function Etiquetas({
  rotulo,
  sugestoes,
  valor,
  onValor,
  placeholder,
}: {
  rotulo: string;
  sugestoes: string[];
  valor: string[];
  onValor: (v: string[]) => void;
  placeholder: string;
}) {
  const [novo, setNovo] = useState("");
  const extras = valor.filter((v) => !sugestoes.includes(v));
  const alternar = (t: string) => onValor(valor.includes(t) ? valor.filter((x) => x !== t) : [...valor, t]);
  function adicionar() {
    const t = novo.trim();
    if (t && !valor.some((v) => v.toLowerCase() === t.toLowerCase()) && valor.length < LIMITES.tags) onValor([...valor, t]);
    setNovo("");
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{rotulo}</p>
      <div className="flex flex-wrap gap-1.5">
        {[...sugestoes, ...extras].map((t) => {
          const ativo = valor.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={ativo}
              onClick={() => alternar(t)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                ativo ? "bg-primary text-primary-foreground ring-primary" : "ring-foreground/15 hover:bg-muted",
              )}
            >
              {t}
              {ativo && !sugestoes.includes(t) && <X className="size-3" />}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label={placeholder}
          value={novo}
          maxLength={40}
          placeholder={placeholder}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              adicionar();
            }
          }}
          className="h-9"
        />
        <button type="button" onClick={adicionar} disabled={!novo.trim()} className="shrink-0 rounded-lg px-3 text-sm font-medium text-primary hover:bg-primary-soft disabled:opacity-40">
          Adicionar
        </button>
      </div>
    </div>
  );
}
