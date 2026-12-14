"use client";

import { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Check,
  CheckCircle2,
  Copy,
  LoaderCircle,
  MapPinned,
  MessageCircle,
  Minus,
  Navigation,
  PackageCheck,
  Plus,
  RotateCcw,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { Aviso } from "@/components/formulario";
import { CampoModal } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { CampoData, CampoDataHora } from "@/components/campo-data";
import { CampoFoto } from "@/components/campo-foto";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatarMoeda, mascaraMoeda, paraNumero, paraTexto } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { marcarEntregue } from "../_comum/actions";
import {
  agoraBrasilia,
  linkWaze,
  momentoBr,
  paraCampoBrasilia,
  PARADAS_POR_ROTA,
  rotaGoogle,
  type Bairro,
  type ContextoEntrega,
  type Entregador,
} from "../_comum/entregas";
import { classeTextarea } from "../_comum/modal-cliente";
import { dataBr, linkWhatsapp, type Encomenda } from "../_comum/tipos";
import {
  fecharAcerto,
  lancarAvulsas,
  registrarEntrega,
  removerFotoComprovante,
  salvarFotoComprovante,
  type DadosAvulsas,
} from "./actions";

const num = (t: string) => {
  const n = paraNumero(t);
  return n == null || Number.isNaN(n) ? 0 : n;
};
const moeda = (v: number) => (v ? paraTexto(v, 2) : "");

/** Moldura dos modais desta tela: cabeçalho colorido, corpo e rodapé fixo. */
export function ModalBase({
  tipo = "novo",
  icone,
  titulo,
  descricao,
  largo,
  erro,
  rodape,
  onFechar,
  children,
}: {
  tipo?: "novo" | "editar" | "excluir" | "entrada";
  icone: LucideIcon;
  titulo: string;
  descricao: string;
  largo?: boolean;
  erro?: string;
  rodape?: React.ReactNode;
  onFechar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className={cn("max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0", largo ? "sm:max-w-lg" : "sm:max-w-md")}>
        <ModalCabecalho tipo={tipo} icone={icone} titulo={titulo} descricao={descricao} />
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          {children}
        </div>
        {rodape && <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">{rodape}</div>}
      </DialogContent>
    </Dialog>
  );
}

function Cancelar({ texto = "Cancelar" }: { texto?: string }) {
  return (
    <DialogClose render={<Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />}>{texto}</DialogClose>
  );
}

// ------------------------------------------------------------------ Entregas avulsas

const CANAIS = ["iFood", "Consumer", "99Food", "WhatsApp", "Balcão"];

export function ModalAvulsas({
  ctx,
  hoje,
  entregadorInicial,
  onFechar,
}: {
  ctx: ContextoEntrega;
  hoje: string;
  entregadorInicial?: string;
  onFechar: () => void;
}) {
  const ativos = ctx.entregadores.filter((e) => e.ativo);
  const [data, setData] = useState(hoje);
  const [canal, setCanal] = useState("");
  const [entregadorId, setEntregadorId] = useState(entregadorInicial && ativos.some((e) => e.id === entregadorInicial) ? entregadorInicial : (ativos[0]?.id ?? ""));
  const [modo, setModo] = useState<"quantidade" | "bairro">("quantidade");
  const [quantidade, setQuantidade] = useState("1");
  const [porBairro, setPorBairro] = useState<Record<string, number>>({});
  /** null = calculado sozinho; texto = digitado. */
  const [valorDigitado, setValorDigitado] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const ent = ativos.find((e) => e.id === entregadorId);
  const valorDoBairro = (b: Bairro) => (ent?.modo === "bairro" && b.pagamento != null ? b.pagamento : (ent?.valorEntrega ?? 0));
  const linhasBairro = ctx.bairros.filter((b) => (porBairro[b.id] ?? 0) > 0);
  const qtd = modo === "quantidade" ? Math.max(0, Math.floor(num(quantidade))) : linhasBairro.reduce((s, b) => s + porBairro[b.id], 0);
  const calculado =
    modo === "quantidade" ? qtd * (ent?.valorEntrega ?? 0) : linhasBairro.reduce((s, b) => s + porBairro[b.id] * valorDoBairro(b), 0);
  const valorFinal = valorDigitado == null ? calculado : num(valorDigitado);

  function enviar() {
    const er: Record<string, string> = {};
    if (!entregadorId) er.entregadorId = "Escolha o entregador.";
    if (qtd < 1) er.quantidade = modo === "quantidade" ? "Pelo menos 1 entrega." : "Informe as entregas de algum bairro.";
    if (Object.keys(er).length) return setErros(er);
    const dados: DadosAvulsas = {
      data,
      canal: canal.trim(),
      entregadorId,
      quantidade: qtd,
      valor: Math.round(valorFinal * 100) / 100,
      porBairro: modo === "bairro" ? linhasBairro.map((b) => ({ nome: b.nome, quantidade: porBairro[b.id], valor: valorDoBairro(b) })) : null,
    };
    iniciar(async () => {
      const r = await lancarAvulsas(dados);
      if (r.ok) {
        notificar.sucesso("Entregas lançadas", `${plural(qtd, "entrega", "entregas")} · ${formatarMoeda(dados.valor)} a pagar`);
        onFechar();
      } else {
        setErros(r.erros ?? {});
        setErro(r.mensagem);
      }
    });
  }

  return (
    <ModalBase
      icone={Bike}
      titulo="Lançar entregas avulsas"
      descricao="Entregas de outros canais (iFood, Consumer...) para o acerto."
      erro={erro}
      onFechar={onFechar}
      rodape={
        <>
          <Cancelar />
          <Button type="button" size="lg" variant="highlight" className="h-11 sm:flex-1" disabled={salvando || !ativos.length} onClick={enviar}>
            {salvando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
            {salvando ? "Lançando..." : "Lançar"}
          </Button>
        </>
      }
    >
      {!ativos.length ? (
        <Aviso tipo="info">Cadastre um entregador ativo na aba Entregadores para lançar entregas.</Aviso>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <CampoModal id="av-data" rotulo="Data">
              <CampoData id="av-data" value={data} max={hoje} onChange={(e) => setData(e.target.value || hoje)} />
            </CampoModal>
            <CampoModal id="av-entregador" rotulo="Entregador" erro={erros.entregadorId}>
              <SelectNativo id="av-entregador" value={entregadorId} onChange={(e) => (setEntregadorId(e.target.value), setValorDigitado(null))}>
                {ativos.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </SelectNativo>
            </CampoModal>
          </div>
          <CampoModal id="av-canal" rotulo="Canal (opcional)">
            <Input id="av-canal" value={canal} maxLength={60} placeholder="Ex.: iFood" onChange={(e) => setCanal(e.target.value)} className="h-10" />
            <div className="flex flex-wrap gap-1.5">
              {CANAIS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCanal(c)}
                  className={cn("rounded-full px-2.5 py-1 text-xs ring-1", canal === c ? "bg-primary text-primary-foreground ring-primary" : "ring-foreground/15 hover:bg-muted")}
                >
                  {c}
                </button>
              ))}
            </div>
          </CampoModal>

          <div role="radiogroup" aria-label="Como lançar" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(["quantidade", "bairro"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={modo === m}
                onClick={() => (setModo(m), setValorDigitado(null), setErros({}))}
                className={cn("rounded-md px-2 py-2 text-sm font-medium transition-colors", modo === m ? "bg-card shadow-xs" : "text-muted-foreground hover:text-foreground")}
              >
                {m === "quantidade" ? "Quantidade" : "Por bairro"}
              </button>
            ))}
          </div>

          {modo === "quantidade" ? (
            <CampoModal id="av-qtd" rotulo="Entregas" erro={erros.quantidade}>
              <Contador id="av-qtd" valor={quantidade} onChange={(v) => (setQuantidade(v), setValorDigitado(null), setErros({}))} />
            </CampoModal>
          ) : ctx.bairros.length ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Entregas por bairro</p>
              <ul className="flex max-h-64 flex-col divide-y overflow-y-auto rounded-xl ring-1 ring-foreground/10">
                {ctx.bairros.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{b.nome}</p>
                      <p className="text-xs text-muted-foreground">{formatarMoeda(valorDoBairro(b))} por entrega</p>
                    </div>
                    <Contador
                      pequeno
                      rotulo={`Entregas em ${b.nome}`}
                      valor={String(porBairro[b.id] ?? 0)}
                      onChange={(v) => (setPorBairro((x) => ({ ...x, [b.id]: Math.max(0, Math.floor(num(v))) })), setValorDigitado(null), setErros({}))}
                    />
                  </li>
                ))}
              </ul>
              {erros.quantidade && <p className="text-xs text-destructive">{erros.quantidade}</p>}
            </div>
          ) : (
            <Aviso tipo="info">Nenhum bairro cadastrado. Cadastre na aba Taxas e bairros ou lance pela quantidade.</Aviso>
          )}

          <CampoModal
            id="av-valor"
            rotulo="A pagar (R$)"
            descricao={ent?.modo === "diaria" ? "Só as entregas: a diária entra no acerto." : `Calculado: ${formatarMoeda(calculado)}. Pode alterar.`}
          >
            <Input
              id="av-valor"
              inputMode="numeric"
              value={valorDigitado ?? moeda(calculado)}
              placeholder="0,00"
              onChange={(e) => setValorDigitado(mascaraMoeda(e.target.value))}
              className="h-10"
            />
          </CampoModal>
        </>
      )}
    </ModalBase>
  );
}

function Contador({ id, valor, rotulo, pequeno, onChange }: { id?: string; valor: string; rotulo?: string; pequeno?: boolean; onChange: (v: string) => void }) {
  const n = Math.max(0, Math.floor(num(valor)));
  const botao = cn("flex shrink-0 items-center justify-center rounded-lg ring-1 ring-foreground/15 hover:bg-muted disabled:opacity-40", pequeno ? "size-8" : "size-10");
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Menos uma" disabled={n <= 0} onClick={() => onChange(String(n - 1))} className={botao}>
        <Minus className="size-4" />
      </button>
      <Input
        id={id}
        aria-label={rotulo}
        inputMode="numeric"
        value={valor}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className={cn("text-center tabular-nums", pequeno ? "h-8 w-12" : "h-10 w-20")}
      />
      <button type="button" aria-label="Mais uma" onClick={() => onChange(String(n + 1))} className={botao}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ Comprovante

export function ModalComprovante({
  encomenda: e,
  fotos,
  entregador,
  onFechar,
}: {
  encomenda: Encomenda;
  fotos: boolean;
  entregador: Entregador | null;
  onFechar: () => void;
}) {
  const entregue = !!e.entregueEm;
  const [momento, setMomento] = useState(e.entregueEm ? paraCampoBrasilia(e.entregueEm) : agoraBrasilia());
  const [recebidoPor, setRecebidoPor] = useState(e.recebidoPor ?? "");
  const [obs, setObs] = useState(e.comprovanteObs ?? "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const [desfazendo, iniciarDesfazer] = useTransition();

  function enviar() {
    if (!momento) return setErros({ momento: "Informe a data e a hora." });
    iniciar(async () => {
      const r = await registrarEntrega(e.id, { momento, recebidoPor: recebidoPor.trim(), obs: obs.trim() });
      if (r.ok) {
        notificar.sucesso(entregue ? "Comprovante atualizado" : "Entrega registrada", `Encomenda #${e.numero}`);
        onFechar();
      } else {
        setErros(r.erros ?? {});
        setErro(r.mensagem);
      }
    });
  }

  function desfazer() {
    notificar.confirmar({
      id: `desfazer-${e.id}`,
      mensagem: `Desfazer a entrega da encomenda #${e.numero}?`,
      descricao: "Ela volta para a lista de entregas pendentes.",
      confirmar: "Desfazer",
      aoConfirmar: () =>
        iniciarDesfazer(async () => {
          const r = await marcarEntregue(e.id, false);
          if (r.ok) {
            notificar.sucesso("Entrega desfeita", `Encomenda #${e.numero}`);
            onFechar();
          } else notificar.erro("Não foi possível desfazer", r.mensagem);
        }),
    });
  }

  const texto = [
    `Olá${e.clienteNome ? `, ${e.clienteNome.split(" ")[0]}` : ""}! Sua encomenda #${e.numero} foi entregue em ${e.entregueEm ? momentoBr(e.entregueEm) : ""}.`,
    e.recebidoPor ? `Recebido por: ${e.recebidoPor}.` : "",
    e.comprovanteFoto ? `Foto da entrega: ${e.comprovanteFoto}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const zap = entregue ? linkWhatsapp(e.clienteWhatsapp, texto) : null;

  return (
    <ModalBase
      tipo={entregue ? "editar" : "entrada"}
      icone={PackageCheck}
      titulo={entregue ? "Comprovante de entrega" : "Registrar entrega"}
      descricao={`#${e.numero}${e.clienteNome ? ` · ${e.clienteNome}` : ""}${entregador ? ` · ${entregador.nome}` : ""}`}
      erro={erro}
      onFechar={onFechar}
      rodape={
        <>
          <Cancelar texto={entregue ? "Fechar" : "Cancelar"} />
          <Button type="button" size="lg" className="h-11 sm:flex-1" disabled={salvando} onClick={enviar}>
            {salvando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Check data-icon="inline-start" />}
            {salvando ? "Salvando..." : entregue ? "Salvar comprovante" : "Confirmar entrega"}
          </Button>
        </>
      }
    >
      {e.endereco && <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm text-muted-foreground">{e.endereco}</p>}
      <CampoModal id="cp-momento" rotulo="Entregue em" erro={erros.momento}>
        <CampoDataHora id="cp-momento" value={momento} onChange={(ev) => (setMomento(ev.target.value), setErros({}))} />
      </CampoModal>
      <CampoModal id="cp-recebido" rotulo="Quem recebeu">
        <Input id="cp-recebido" value={recebidoPor} maxLength={100} placeholder="Ex.: a própria cliente, porteiro João" onChange={(ev) => setRecebidoPor(ev.target.value)} className="h-10" />
      </CampoModal>
      <CampoModal id="cp-obs" rotulo="Observação">
        <textarea id="cp-obs" rows={2} value={obs} maxLength={500} placeholder="Ex.: deixado na portaria" onChange={(ev) => setObs(ev.target.value)} className={classeTextarea} />
      </CampoModal>
      <div className="flex items-center gap-4">
        <CampoFoto
          url={e.comprovanteFoto}
          nome={`Comprovante da encomenda #${e.numero}`}
          ativo={fotos}
          onEnviar={(d) => salvarFotoComprovante(e.id, d)}
          onRemover={() => removerFotoComprovante(e.id)}
          className="size-24 shrink-0"
        />
        <p className="text-sm text-muted-foreground">Foto da entrega (opcional): o pacote na porta, a assinatura ou quem recebeu. É salva na hora.</p>
      </div>

      {entregue && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {zap && (
            <Button variant="outline" className="sm:flex-1" render={<a href={zap} target="_blank" rel="noreferrer" />}>
              <MessageCircle data-icon="inline-start" />
              Enviar ao cliente
            </Button>
          )}
          <Button variant="outline" className="text-destructive sm:flex-1" disabled={desfazendo || !!e.acertoId} onClick={desfazer} title={e.acertoId ? "Paga num acerto: desfaça o acerto antes" : undefined}>
            <RotateCcw data-icon="inline-start" />
            Desfazer entrega
          </Button>
        </div>
      )}
    </ModalBase>
  );
}

// ------------------------------------------------------------------ Rota

export function ModalRota({
  dia,
  paradas: iniciais,
  ctx,
  entregador,
  onFechar,
}: {
  dia: string;
  paradas: Encomenda[];
  ctx: ContextoEntrega;
  /** Entregador do filtro (para mandar a rota no WhatsApp dele). */
  entregador: Entregador | null;
  onFechar: () => void;
}) {
  const [ordem, setOrdem] = useState(iniciais);
  const origem = ctx.config.origem ? ctx.config.origem : null;
  const [partida, setPartida] = useState<"negocio" | "aqui">(origem ? "negocio" : "aqui");
  const textoOrigem = partida === "negocio" && origem ? [origem.rua, origem.numero, origem.bairro, origem.cidade, origem.uf].filter(Boolean).join(", ") : null;

  const mover = (i: number, d: -1 | 1) =>
    setOrdem((l) => {
      const n = [...l];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  // O Google Maps aceita até 10 paradas por link: rotas maiores viram partes.
  const partes: { de: number; ate: number; url: string }[] = [];
  for (let i = 0; i < ordem.length; i += PARADAS_POR_ROTA) {
    const trecho = ordem.slice(i, i + PARADAS_POR_ROTA);
    const saida = i === 0 ? textoOrigem : ordem[i - 1].endereco;
    partes.push({ de: i + 1, ate: i + trecho.length, url: rotaGoogle(saida, trecho.map((e) => ({ endereco: e.endereco! }))) });
  }

  const lista = [
    `Entregas de ${dataBr(dia)}:`,
    ...ordem.map((e, i) => `${i + 1}. #${e.numero}${e.clienteNome ? ` ${e.clienteNome}` : ""}${e.horaEntrega ? ` (${e.horaEntrega})` : ""}\n   ${e.endereco}`),
    "",
    ...partes.map((p, i) => (partes.length > 1 ? `Rota parte ${i + 1}: ${p.url}` : `Rota: ${p.url}`)),
  ].join("\n");
  const zap = entregador ? linkWhatsapp(entregador.telefone, lista) : null;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(lista);
      notificar.sucesso("Lista copiada", "Cole no WhatsApp do entregador.");
    } catch {
      notificar.erro("Não foi possível copiar");
    }
  }

  return (
    <ModalBase
      tipo="editar"
      icone={MapPinned}
      titulo={`Rota de ${dataBr(dia)}`}
      descricao={`${plural(ordem.length, "parada", "paradas")}. Ajuste a ordem e abra no mapa.`}
      largo
      onFechar={onFechar}
      rodape={<Cancelar texto="Fechar" />}
    >
      <CampoModal id="rota-partida" rotulo="Saindo de">
        <SelectNativo id="rota-partida" value={partida} onChange={(e) => setPartida(e.target.value as typeof partida)}>
          {origem && <option value="negocio">Endereço do negócio</option>}
          <option value="aqui">Onde o celular estiver</option>
        </SelectNativo>
        {!origem && <p className="text-xs text-muted-foreground">Cadastre o endereço de saída na aba Taxas e bairros.</p>}
      </CampoModal>

      <ol className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
        {ordem.map((e, i) => (
          <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                #{e.numero} {e.clienteNome}
                {e.horaEntrega && <span className="font-normal text-muted-foreground"> · {e.horaEntrega}</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{e.endereco}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" aria-label={`Subir a parada ${i + 1}`} disabled={i === 0} onClick={() => mover(i, -1)} className="flex size-8 items-center justify-center rounded-lg ring-1 ring-foreground/15 hover:bg-muted disabled:opacity-30">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" aria-label={`Descer a parada ${i + 1}`} disabled={i === ordem.length - 1} onClick={() => mover(i, 1)} className="flex size-8 items-center justify-center rounded-lg ring-1 ring-foreground/15 hover:bg-muted disabled:opacity-30">
                <ArrowDown className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2">
        {partes.map((p, i) => (
          <Button key={i} size="lg" className="h-11" render={<a href={p.url} target="_blank" rel="noreferrer" />}>
            <Navigation data-icon="inline-start" />
            {partes.length > 1 ? `Abrir no Google Maps · paradas ${p.de} a ${p.ate}` : "Abrir no Google Maps"}
          </Button>
        ))}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={copiar}>
            <Copy data-icon="inline-start" />
            Copiar lista
          </Button>
          {zap ? (
            <Button variant="outline" render={<a href={zap} target="_blank" rel="noreferrer" />}>
              <MessageCircle data-icon="inline-start" />
              Enviar ao entregador
            </Button>
          ) : (
            <Button variant="outline" render={<a href={linkWaze(ordem[0]?.endereco ?? "")} target="_blank" rel="noreferrer" />}>
              <Navigation data-icon="inline-start" />
              1ª parada no Waze
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">O Waze não monta rotas com várias paradas: use o botão do Waze em cada entrega.</p>
      </div>
    </ModalBase>
  );
}

// ------------------------------------------------------------------ Fechar acerto

export function ModalFecharAcerto({
  entregador,
  inicio,
  fim,
  entregas,
  diarias,
  saldo,
  onFechar,
}: {
  entregador: Entregador;
  inicio: string;
  fim: string;
  entregas: number;
  diarias: number;
  saldo: number;
  onFechar: () => void;
}) {
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();

  function confirmar() {
    iniciar(async () => {
      const r = await fecharAcerto(entregador.id, inicio, fim);
      if (r.ok) {
        notificar.sucesso("Acerto fechado", `${entregador.nome} · ${formatarMoeda(r.valor ?? saldo)}`);
        onFechar();
      } else setErro(r.mensagem);
    });
  }

  return (
    <ModalBase
      tipo="entrada"
      icone={Wallet}
      titulo="Fechar acerto"
      descricao={`${entregador.nome} · ${dataBr(inicio)} a ${dataBr(fim)}`}
      erro={erro}
      onFechar={onFechar}
      rodape={
        <>
          <Cancelar />
          <Button type="button" size="lg" className="h-11 sm:flex-1" disabled={salvando} onClick={confirmar}>
            {salvando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <CheckCircle2 data-icon="inline-start" />}
            {salvando ? "Fechando..." : `Pagar ${formatarMoeda(saldo)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2 rounded-xl bg-muted/60 p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Entregas pendentes</span>
          <span className="tabular-nums">{entregas}</span>
        </div>
        {diarias > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">Diárias ({formatarMoeda(entregador.diaria)} cada)</span>
            <span className="tabular-nums">{diarias}</span>
          </div>
        )}
        <div className="mt-1 flex items-end justify-between border-t pt-2">
          <span className="font-medium">Total a pagar</span>
          <span className="text-2xl font-bold tabular-nums">{formatarMoeda(saldo)}</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        As entregas pendentes do período ficam marcadas como pagas. Se precisar corrigir, desfaça o acerto no histórico.
      </p>
    </ModalBase>
  );
}
