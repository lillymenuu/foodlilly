"use client";

import { useRef, useState, useTransition } from "react";
import { CalendarHeart, LoaderCircle, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalFormulario } from "@/components/cadastro";
import { Calendario } from "@/components/campo-data";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { mascaraTelefone } from "@/lib/cadastro";

import { salvarCliente, type DadosCliente } from "./actions";
import { geocodificar } from "./geo";
import {
  ENDERECO_VAZIO,
  hojeBr,
  LIMITES,
  mascaraCep,
  MESES_LONGOS,
  textoData,
  textoEndereco,
  type Cliente,
  type DataImportante,
  type EnderecoPartes,
} from "./tipos";

export const classeTextarea =
  "w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Endereço salvo antes das partes (só texto): vira a "rua" para não se perder. */
function partesIniciais(c?: Cliente): EnderecoPartes | null {
  if (c?.enderecoPartes) return { ...ENDERECO_VAZIO, ...c.enderecoPartes };
  if (c?.endereco) return { ...ENDERECO_VAZIO, rua: c.endereco.slice(0, 150) };
  return null;
}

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
  onSalvo: (id: string, nome: string, endereco: EnderecoPartes | null) => void;
}) {
  const [nome, setNome] = useState(cliente?.nome ?? nomeInicial ?? "");
  const [whatsapp, setWhatsapp] = useState(mascaraTelefone(cliente?.whatsapp ?? "", "BR"));
  const [endereco, setEndereco] = useState<EnderecoPartes | null>(partesIniciais(cliente));
  const [datas, setDatas] = useState<DataImportante[]>(cliente?.datas ?? []);
  // Modais por cima: endereço e data (índice editado ou "nova").
  const [modalEndereco, setModalEndereco] = useState(false);
  const [modalData, setModalData] = useState<number | "nova" | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function enviar() {
    if (!nome.trim()) return setErros({ nome: "Informe o nome." });
    const dados: DadosCliente = { nome, whatsapp, endereco, datas };
    iniciar(async () => {
      const r = await salvarCliente(dados, cliente?.id);
      if (r.ok && r.id) onSalvo(r.id, r.nome ?? nome, endereco);
      else if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
      }
    });
  }

  const textoEnd = endereco ? textoEndereco(endereco) : "";
  const ordenadas = datas.map((d, i) => ({ d, i })).sort((a, b) => a.d.mes - b.d.mes || a.d.dia - b.d.dia);

  return (
    <>
      <ModalFormulario
        editando={!!cliente}
        item="cliente"
        subtitulo={cliente?.nome}
        largo
        descricaoNovo="Contato, endereço e datas importantes."
        salvando={salvando}
        erroGeral={erroGeral}
        onFechar={onFechar}
        onEnviar={enviar}
      >
        <CampoModal id="cli-nome" rotulo="Nome *" erro={erros.nome}>
          <Input
            id="cli-nome"
            value={nome}
            maxLength={LIMITES.nome}
            placeholder="Ex.: Maria Silva"
            aria-invalid={!!erros.nome}
            onChange={(e) => {
              setNome(e.target.value);
              setErros((x) => ({ ...x, nome: "" }));
            }}
            className="h-10"
          />
        </CampoModal>
        <CampoModal id="cli-zap" rotulo="WhatsApp" erro={erros.whatsapp}>
          <Input
            id="cli-zap"
            inputMode="tel"
            value={whatsapp}
            placeholder="(11) 99999-9999"
            aria-invalid={!!erros.whatsapp}
            onChange={(e) => {
              setWhatsapp(mascaraTelefone(e.target.value, "BR"));
              setErros((x) => ({ ...x, whatsapp: "" }));
            }}
            className="h-10"
          />
        </CampoModal>

        {/* Endereço */}
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">Endereço</p>
          <p className="text-xs text-muted-foreground">Vem preenchido nas encomendas com entrega.</p>
          {textoEnd ? (
            <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3 ring-1 ring-foreground/10">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="min-w-0 flex-1 text-sm">{textoEnd}</p>
              <div className="flex shrink-0 gap-1">
                <button type="button" aria-label="Editar endereço" onClick={() => setModalEndereco(true)} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground">
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label="Remover endereço" onClick={() => setEndereco(null)} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setModalEndereco(true)}
              className="flex h-10 items-center gap-2 rounded-lg border border-dashed border-input px-3 text-sm text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary"
            >
              <Search className="size-4" />
              Buscar endereço pelo CEP
            </button>
          )}
          {erros.endereco && <p className="text-xs text-destructive">{erros.endereco}</p>}
        </div>

        {/* Datas importantes */}
        <div className="flex flex-col gap-3 border-t pt-5">
          <div>
            <p className="flex items-center gap-2 font-semibold">
              <CalendarHeart className="size-4 text-highlight-strong" />
              Datas importantes
            </p>
            <p className="text-xs text-muted-foreground">
              Aniversários e datas da família. Aparecem no Painel para você lembrar de oferecer no dia certo.
            </p>
          </div>
          {ordenadas.length > 0 && (
            <ul className="flex flex-col gap-2">
              {ordenadas.map(({ d, i }) => (
                <li key={i} className="flex items-center gap-3 rounded-xl bg-muted/50 py-2 pr-1.5 pl-3 ring-1 ring-foreground/10">
                  <span className="flex w-11 shrink-0 flex-col items-center rounded-lg bg-card py-1 text-center ring-1 ring-foreground/10">
                    <span className="text-sm leading-tight font-bold tabular-nums">{String(d.dia).padStart(2, "0")}</span>
                    <span className="text-[10px] leading-tight text-muted-foreground uppercase">{MESES_LONGOS[d.mes - 1].slice(0, 3)}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{d.descricao}</p>
                    <p className="text-xs text-muted-foreground">{textoData(d)}</p>
                  </div>
                  <button type="button" aria-label={`Editar ${d.descricao}`} onClick={() => setModalData(i)} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground">
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" aria-label={`Remover ${d.descricao}`} onClick={() => setDatas((l) => l.filter((_, j) => j !== i))} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {datas.length < LIMITES.datas && (
            <button type="button" onClick={() => setModalData("nova")} className="flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-primary hover:bg-primary-soft">
              <Plus className="size-4" />
              Adicionar data
            </button>
          )}
        </div>
      </ModalFormulario>

      {modalEndereco && (
        <ModalEndereco
          inicial={endereco}
          onFechar={() => setModalEndereco(false)}
          onSalvar={(p) => {
            setEndereco(p);
            setErros((x) => ({ ...x, endereco: "" }));
            setModalEndereco(false);
          }}
        />
      )}
      {modalData !== null && (
        <ModalDataImportante
          inicial={modalData === "nova" ? undefined : datas[modalData]}
          onFechar={() => setModalData(null)}
          onSalvar={(d) => {
            setDatas((l) => (modalData === "nova" ? [...l, d] : l.map((x, j) => (j === modalData ? d : x))));
            setModalData(null);
          }}
        />
      )}
    </>
  );
}

// ------------------------------------------------------------------ Endereço

type BuscaCep = "parado" | "buscando" | "achou" | "nao_achou" | "falhou";

/** Busca o CEP no ViaCEP (e na BrasilAPI, se ele falhar). Só o CEP sai do navegador. */
async function buscarCep(cep: string): Promise<Omit<EnderecoPartes, "cep" | "numero" | "complemento"> | null> {
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    if (r.ok) {
      const j = await r.json();
      if (j.erro) return null;
      return { rua: j.logradouro ?? "", bairro: j.bairro ?? "", cidade: j.localidade ?? "", uf: j.uf ?? "" };
    }
  } catch {
    // tenta a outra
  }
  const r = await fetch(`https://brasilapi.com.br/api/cep/v1/${cep}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("cep");
  const j = await r.json();
  return { rua: j.street ?? "", bairro: j.neighborhood ?? "", cidade: j.city ?? "", uf: j.state ?? "" };
}

/** Endereço pelo CEP (também usado para o endereço de saída das entregas). */
export function ModalEndereco({
  inicial,
  titulo = "endereço",
  onFechar,
  onSalvar,
}: {
  inicial: EnderecoPartes | null;
  /** Nome do item no cabeçalho (ex.: "endereço de saída"). */
  titulo?: string;
  onFechar: () => void;
  onSalvar: (p: EnderecoPartes) => void;
}) {
  const [salvando, setSalvando] = useState(false);
  const [p, setP] = useState<EnderecoPartes>({ ...(inicial ?? ENDERECO_VAZIO), cep: mascaraCep(inicial?.cep ?? "") });
  const [busca, setBusca] = useState<BuscaCep>("parado");
  const [erros, setErros] = useState<Record<string, string>>({});
  const numero = useRef<HTMLInputElement>(null);
  const ultimaBusca = useRef("");
  const muda = (k: keyof EnderecoPartes, v: string) => {
    setP((x) => ({ ...x, [k]: v }));
    setErros((e) => ({ ...e, [k]: "" }));
  };

  async function procurar(cep: string) {
    if (cep.length !== 8 || cep === ultimaBusca.current) return;
    ultimaBusca.current = cep;
    setBusca("buscando");
    try {
      const achado = await buscarCep(cep);
      if (ultimaBusca.current !== cep) return;
      if (!achado) return setBusca("nao_achou");
      setP((x) => ({ ...x, ...achado }));
      setBusca("achou");
      // CEP de cidade inteira vem sem rua: o foco vai para ela; senão, para o número.
      requestAnimationFrame(() => (achado.rua ? numero.current : document.getElementById("end-rua"))?.focus());
    } catch {
      if (ultimaBusca.current === cep) setBusca("falhou");
    }
  }

  async function salvar() {
    const e: Record<string, string> = {};
    const cep = p.cep.replace(/\D/g, "");
    if (cep && cep.length !== 8) e.cep = "O CEP tem 8 números.";
    if (!p.rua.trim()) e.rua = "Informe a rua.";
    if (!p.numero.trim()) e.numero = "Informe o número (ou S/N).";
    if (p.uf && !/^[A-Za-z]{2}$/.test(p.uf.trim())) e.uf = "UF com 2 letras.";
    if (Object.keys(e).length) return setErros(e);
    const final: EnderecoPartes = { ...p, cep, uf: p.uf.trim().toUpperCase() };
    // Coordenadas para a taxa por distância: só busca de novo se o endereço mudou.
    const igual =
      inicial &&
      typeof inicial.lat === "number" &&
      (["cep", "rua", "numero", "cidade", "uf"] as const).every(
        (k) => (inicial[k] ?? "").trim().toLowerCase() === (final[k] ?? "").trim().toLowerCase(),
      );
    if (igual) return onSalvar({ ...final, lat: inicial.lat, lon: inicial.lon });
    setSalvando(true);
    const c = await geocodificar(final);
    setSalvando(false);
    onSalvar({ ...final, lat: c?.lat ?? null, lon: c?.lon ?? null });
  }

  const travado = busca === "buscando";
  return (
    <ModalFormulario
      editando={!!inicial}
      item={titulo}
      descricaoNovo="Digite o CEP: rua, bairro e cidade vêm sozinhos."
      subtitulo="Digite o CEP: rua, bairro e cidade vêm sozinhos."
      salvando={salvando}
      onFechar={onFechar}
      onEnviar={salvar}
    >
      <CampoModal id="end-cep" rotulo="CEP" erro={erros.cep}>
        <div className="relative">
          <Input
            id="end-cep"
            inputMode="numeric"
            autoFocus
            value={p.cep}
            placeholder="00000-000"
            aria-invalid={!!erros.cep}
            onChange={(ev) => {
              const v = mascaraCep(ev.target.value);
              muda("cep", v);
              const d = v.replace(/\D/g, "");
              if (d.length === 8) procurar(d);
              else {
                ultimaBusca.current = "";
                setBusca("parado");
              }
            }}
            className="h-10 pr-10"
          />
          {travado && <LoaderCircle aria-label="Buscando o CEP" className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>
        <p aria-live="polite" className={cn("text-xs", busca === "nao_achou" || busca === "falhou" ? "text-destructive" : "text-muted-foreground")}>
          {busca === "nao_achou"
            ? "CEP não encontrado. Confira os números ou preencha à mão."
            : busca === "falhou"
              ? "Não foi possível buscar o CEP agora. Preencha à mão."
              : busca === "achou"
                ? "Endereço encontrado. Falta o número."
                : ""}
        </p>
      </CampoModal>
      <CampoModal id="end-rua" rotulo="Rua *" erro={erros.rua}>
        <Input id="end-rua" value={p.rua} maxLength={150} disabled={travado} placeholder="Ex.: Rua das Flores" aria-invalid={!!erros.rua} onChange={(e) => muda("rua", e.target.value)} className="h-10" />
      </CampoModal>
      <div className="grid grid-cols-[7rem_1fr] gap-4">
        <CampoModal id="end-numero" rotulo="Número *" erro={erros.numero}>
          <Input ref={numero} id="end-numero" value={p.numero} maxLength={20} placeholder="123" aria-invalid={!!erros.numero} onChange={(e) => muda("numero", e.target.value)} className="h-10" />
        </CampoModal>
        <CampoModal id="end-compl" rotulo="Complemento">
          <Input id="end-compl" value={p.complemento} maxLength={100} placeholder="Apto, bloco, referência" onChange={(e) => muda("complemento", e.target.value)} className="h-10" />
        </CampoModal>
      </div>
      <CampoModal id="end-bairro" rotulo="Bairro">
        <Input id="end-bairro" value={p.bairro} maxLength={100} disabled={travado} onChange={(e) => muda("bairro", e.target.value)} className="h-10" />
      </CampoModal>
      <div className="grid grid-cols-[1fr_5rem] gap-4">
        <CampoModal id="end-cidade" rotulo="Cidade">
          <Input id="end-cidade" value={p.cidade} maxLength={100} disabled={travado} onChange={(e) => muda("cidade", e.target.value)} className="h-10" />
        </CampoModal>
        <CampoModal id="end-uf" rotulo="UF" erro={erros.uf}>
          <Input id="end-uf" value={p.uf} maxLength={2} disabled={travado} aria-invalid={!!erros.uf} onChange={(e) => muda("uf", e.target.value.replace(/[^a-z]/gi, "").toUpperCase())} className="h-10 text-center uppercase" />
        </CampoModal>
      </div>
    </ModalFormulario>
  );
}

// ------------------------------------------------------------------ Data importante

const SUGESTOES_DATA = ["Aniversário", "Aniversário de casamento", "Aniversário do filho", "Aniversário da filha", "Aniversário de namoro"];

function ModalDataImportante({
  inicial,
  onFechar,
  onSalvar,
}: {
  inicial?: DataImportante;
  onFechar: () => void;
  onSalvar: (d: DataImportante) => void;
}) {
  const hoje = hojeBr();
  const anoAtual = +hoje.slice(0, 4);
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  // Sem ano guardado, o calendário marca o dia no ano atual.
  const [data, setData] = useState(
    inicial ? `${inicial.ano ?? anoAtual}-${String(inicial.mes).padStart(2, "0")}-${String(inicial.dia).padStart(2, "0")}` : "",
  );
  const [contarAnos, setContarAnos] = useState(inicial ? !!inicial.ano : true);
  const [erros, setErros] = useState<Record<string, string>>({});

  function salvar() {
    const e: Record<string, string> = {};
    if (!descricao.trim()) e.descricao = "Diga que data é essa.";
    if (!data) e.data = "Escolha o dia no calendário.";
    if (Object.keys(e).length) return setErros(e);
    onSalvar({ descricao: descricao.trim(), dia: +data.slice(8, 10), mes: +data.slice(5, 7), ano: contarAnos ? +data.slice(0, 4) : null });
  }

  const escolhida = data ? { descricao, dia: +data.slice(8, 10), mes: +data.slice(5, 7), ano: null } : null;
  const anos = contarAnos && data ? anoAtual - +data.slice(0, 4) : 0;

  return (
    <ModalFormulario
      editando={!!inicial}
      item="data importante"
      genero="f"
      subtitulo={inicial?.descricao}
      descricaoNovo="Escolha o dia no calendário: ela se repete todo ano."
      salvando={false}
      onFechar={onFechar}
      onEnviar={salvar}
    >
      <CampoModal id="dt-desc" rotulo="Que data é essa? *" erro={erros.descricao}>
        <Input
          id="dt-desc"
          value={descricao}
          maxLength={60}
          placeholder="Ex.: Aniversário"
          aria-invalid={!!erros.descricao}
          onChange={(e) => {
            setDescricao(e.target.value);
            setErros((x) => ({ ...x, descricao: "" }));
          }}
          className="h-10"
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          {SUGESTOES_DATA.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={descricao === s}
              onClick={() => {
                setDescricao(s);
                setErros((x) => ({ ...x, descricao: "" }));
              }}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                descricao === s ? "bg-primary text-primary-foreground ring-primary" : "ring-foreground/15 hover:bg-muted",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </CampoModal>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Dia *</p>
        <div className={cn("flex justify-center rounded-2xl p-3 ring-1", erros.data ? "ring-destructive" : "ring-foreground/10")}>
          <Calendario
            valor={data}
            anos={{ de: anoAtual - 100, ate: anoAtual + 1 }}
            onEscolher={(v) => {
              setData(v);
              setErros((x) => ({ ...x, data: "" }));
            }}
          />
        </div>
        {erros.data && <p className="text-xs text-destructive">{erros.data}</p>}
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-muted/50 p-3 ring-1 ring-foreground/10">
        <span>
          <span className="block text-sm font-medium">Contar os anos</span>
          <span className="block text-xs text-muted-foreground">Usa o ano escolhido para mostrar quantos anos faz (idade, tempo de casados).</span>
        </span>
        <Switch checked={contarAnos} onCheckedChange={setContarAnos} aria-label="Contar os anos" />
      </label>

      {escolhida && (
        <p aria-live="polite" className="rounded-xl bg-highlight-soft px-3 py-2 text-sm text-highlight-foreground">
          Todo ano em <strong>{textoData(escolhida)}</strong>
          {anos > 0 ? ` · faz ${anos} ${anos === 1 ? "ano" : "anos"} em ${anoAtual}` : ""}.
        </p>
      )}
    </ModalFormulario>
  );
}
