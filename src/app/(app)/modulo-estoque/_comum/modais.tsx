"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CircleCheck,
  CirclePlus,
  LoaderCircle,
  MapPin,
  MapPinOff,
  Minus,
  Plus,
  Settings2,
  Tag,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { CampoModal, semErro } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Aviso } from "@/components/formulario";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatarMoeda, mascaraMilhar, paraNumero, paraTexto } from "@/lib/numero-br";
import { compararNome } from "@/lib/texto";

import {
  listarMovimentos,
  registrarBaixa,
  registrarEntrada,
  salvarCadastroEstoque,
  transferirEstoque,
  type MovimentoLista,
} from "./actions";
import {
  Alternador,
  CaixaSaldo,
  CampoData,
  CampoPosicao,
  CampoResponsaveis,
} from "./campos";
import {
  BAIXAS,
  DIAS_CONSUMO,
  DIAS_MINIMO,
  DIAS_PEDIDO,
  ENTRADAS,
  ROTULO_MOVIMENTO,
  dataBr,
  diasAte,
  ehEntrada,
  formatarCustoUnitario,
  formatarQtd,
  hojeBr,
  situacaoDe,
  SITUACOES,
  type Situacao,
  unidadeCurta,
  type CadastroEstoque,
  type ItemComEstoque,
  type ItemEstoque,
  type Lote,
  type ModoMinimo,
  type Posicao,
  type Responsavel,
  type TipoMovimento,
} from "./tipos";

export const numero = (t: string) => {
  const n = paraNumero(t);
  return n == null || Number.isNaN(n) ? null : n;
};
export const textoQtd = (n: number | null) =>
  n == null ? "" : mascaraMilhar(paraTexto(n), 3);

// ------------------------------------------------------------ Moldura

const ACAO: Record<"novo" | "editar" | "excluir" | "entrada", string> = {
  novo: "",
  editar: "",
  excluir: "bg-destructive text-white hover:bg-destructive/90",
  entrada: "bg-success text-white hover:bg-success/90",
};

export function ModalBase({
  tipo,
  icone,
  titulo,
  descricao,
  rotuloAcao,
  iconeAcao: IconeAcao,
  salvando,
  desabilitado,
  erroGeral,
  semAcao,
  onFechar,
  onEnviar,
  children,
}: {
  tipo: keyof typeof ACAO;
  icone: LucideIcon;
  titulo: string;
  descricao: string;
  rotuloAcao: string;
  iconeAcao?: LucideIcon;
  salvando: boolean;
  desabilitado?: boolean;
  erroGeral?: string;
  /** Sem botão de ação (só Fechar). */
  semAcao?: boolean;
  onFechar: () => void;
  onEnviar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <ModalCabecalho tipo={tipo} icone={icone} titulo={titulo} descricao={descricao} />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!salvando && !desabilitado) onEnviar();
          }}
        >
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            {erroGeral && <Aviso tipo="erro">{erroGeral}</Aviso>}
            {children}
          </div>
          <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
            <DialogClose
              render={
                <Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />
              }
            >
              {semAcao ? "Fechar" : "Cancelar"}
            </DialogClose>
            {!semAcao && (
              <Button
                type="submit"
                size="lg"
                variant={tipo === "novo" ? "highlight" : "default"}
                disabled={salvando || desabilitado}
                className={cn("h-11 sm:flex-1", ACAO[tipo])}
              >
                {salvando ? (
                  <LoaderCircle className="animate-spin" data-icon="inline-start" />
                ) : (
                  IconeAcao && <IconeAcao data-icon="inline-start" />
                )}
                {salvando ? "Salvando..." : rotuloAcao}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Campo numérico com a unidade à direita. */
export function CampoQtd({
  id,
  rotulo,
  descricao,
  valor,
  onValor,
  unidade,
  erro,
  placeholder = "0",
  casas = 3,
  children,
}: {
  id: string;
  rotulo: string;
  descricao?: string;
  valor: string;
  onValor: (v: string) => void;
  unidade?: string;
  erro?: string;
  placeholder?: string;
  casas?: number;
  children?: React.ReactNode;
}) {
  return (
    <CampoModal id={id} rotulo={rotulo} descricao={descricao} erro={erro}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            id={id}
            inputMode="decimal"
            value={valor}
            placeholder={placeholder}
            onChange={(e) => onValor(mascaraMilhar(e.target.value, casas))}
            aria-invalid={Boolean(erro)}
            className={unidade ? "pr-12" : undefined}
          />
          {unidade && (
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
              {unidade}
            </span>
          )}
        </div>
        {children}
      </div>
    </CampoModal>
  );
}

/** Texto livre de várias linhas (observações). */
export function CampoTexto({
  id,
  valor,
  onValor,
  placeholder = "Observações opcionais",
}: {
  id: string;
  valor: string;
  onValor: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <textarea
      id={id}
      value={valor}
      maxLength={500}
      rows={2}
      onChange={(e) => onValor(e.target.value)}
      placeholder={placeholder}
      className="w-full resize-none rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    />
  );
}

// ------------------------------------------------------------ Cadastro no estoque

export function ModalCadastro({
  item,
  pendentes,
  posicoes,
  onPosicaoCriada,
  onFechar,
  onConcluido,
}: {
  /** Sem item: escolher entre os insumos ainda sem cadastro. */
  item?: ItemEstoque;
  pendentes: ItemEstoque[];
  posicoes: Posicao[];
  onPosicaoCriada: (p: Posicao) => void;
  onFechar: () => void;
  onConcluido: (titulo: string, descricao: string) => void;
}) {
  const c = item?.cadastro ?? null;
  const editando = Boolean(c);
  const [insumoId, setInsumoId] = useState(item?.insumoId ?? "");
  const [posicaoId, setPosicaoId] = useState<string | null>(c?.posicaoId ?? null);
  const [modo, setModo] = useState<ModoMinimo>(c?.minimoModo ?? "manual");
  const [minimo, setMinimo] = useState(textoQtd(c?.minimoManual ?? null));
  const [pedido, setPedido] = useState(textoQtd(c?.pedidoManual ?? null));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const escolhido = item ?? pendentes.find((p) => p.insumoId === insumoId);
  const un = escolhido ? unidadeCurta(escolhido.unidade) : undefined;

  function enviar() {
    const e: Record<string, string> = {};
    if (!insumoId) e.insumoId = "Escolha o insumo.";
    const nMin = numero(minimo);
    const nPed = numero(pedido);
    if (minimo.trim() && nMin == null) e.estoqueMinimo = "Valor inválido.";
    if (pedido.trim() && nPed == null) e.pontoPedido = "Valor inválido.";
    if (modo === "manual" && nMin != null && nPed != null && nPed < nMin)
      e.pontoPedido = "Use um valor maior ou igual ao mínimo.";
    if (Object.keys(e).length) {
      setErros(e);
      return;
    }
    iniciar(async () => {
      const r = await salvarCadastroEstoque({
        insumoId,
        posicaoId,
        minimoModo: modo,
        estoqueMinimo: modo === "manual" ? nMin : null,
        pontoPedido: modo === "manual" ? nPed : null,
      });
      if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
        return;
      }
      onConcluido(
        editando ? "Estoque atualizado" : "Cadastro concluído",
        escolhido?.nome ?? "",
      );
    });
  }

  return (
    <ModalBase
      tipo={editando ? "editar" : "novo"}
      icone={editando ? Settings2 : CirclePlus}
      titulo={editando ? "Configurar estoque" : "Cadastrar no estoque"}
      descricao={
        editando
          ? (item?.nome ?? "")
          : "Escolha onde o insumo fica e quando avisar para repor."
      }
      rotuloAcao={editando ? "Salvar alterações" : "Concluir cadastro"}
      iconeAcao={editando ? undefined : CirclePlus}
      salvando={salvando}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      {item ? (
        <div className="flex gap-3 rounded-xl border border-highlight/40 bg-highlight-soft/60 p-4 text-sm">
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-highlight-strong" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Vinculado ao insumo &quot;{item.nome}&quot;</p>
            <p className="text-xs text-muted-foreground">
              {item.categoria} · unidade {unidadeCurta(item.unidade)} · preço de referência{" "}
              {formatarCustoUnitario(item.custoReferencia)}/{unidadeCurta(item.unidade)}
            </p>
            <Link
              href="/modulo-precificacao/insumos"
              className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-amber-700 hover:underline"
            >
              Nome, categoria e unidade são alterados em Insumos
              <ArrowUpRight className="size-3" />
            </Link>
          </div>
        </div>
      ) : (
        <CampoModal
          id="estoque-insumo"
          rotulo="Insumo"
          descricao="Os insumos vêm do cadastro do Precificar."
          erro={erros.insumoId}
        >
          <SelectNativo
            id="estoque-insumo"
            value={insumoId}
            onChange={(e) => {
              setInsumoId(e.target.value);
              setErros(semErro("insumoId"));
            }}
            aria-invalid={Boolean(erros.insumoId)}
          >
            <option value="" disabled>
              {pendentes.length ? "Selecione um insumo" : "Todos os insumos já estão no estoque"}
            </option>
            {[...pendentes].sort(compararNome).map((p) => (
              <option key={p.insumoId} value={p.insumoId}>
                {p.nome} ({p.categoria})
              </option>
            ))}
          </SelectNativo>
          <Link
            href="/modulo-precificacao/insumos"
            className="inline-flex w-fit items-center gap-0.5 text-xs font-semibold text-amber-700 hover:underline"
          >
            Não encontrou? Cadastre em Insumos
            <ArrowUpRight className="size-3" />
          </Link>
        </CampoModal>
      )}

      <CampoPosicao
        id="estoque-posicao"
        posicoes={posicoes}
        valor={posicaoId}
        onValor={setPosicaoId}
        onCriada={onPosicaoCriada}
        descricao="Posição padrão das entradas (dá para mudar em cada entrada)."
        erro={erros.posicaoId}
      />

      <SecaoMinimo
        modo={modo}
        onModo={setModo}
        minimo={minimo}
        onMinimo={setMinimo}
        pedido={pedido}
        onPedido={setPedido}
        erros={erros}
        onErros={setErros}
        unidade={un}
        cadastro={c}
      />
    </ModalBase>
  );
}

/** Estoque mínimo e ponto de pedido: manual ou automático (pelo consumo). */
export function SecaoMinimo({
  modo,
  onModo,
  minimo,
  onMinimo,
  pedido,
  onPedido,
  erros,
  onErros,
  unidade,
  cadastro,
  textoAviso = "Quando avisar para repor.",
}: {
  modo: ModoMinimo;
  onModo: (m: ModoMinimo) => void;
  minimo: string;
  onMinimo: (v: string) => void;
  pedido: string;
  onPedido: (v: string) => void;
  erros: Record<string, string>;
  onErros: (f: (e: Record<string, string>) => Record<string, string>) => void;
  unidade?: string;
  cadastro: CadastroEstoque | null;
  textoAviso?: string;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Estoque mínimo</p>
          <p className="text-xs text-muted-foreground">{textoAviso}</p>
        </div>
        <Alternador
          rotulo="Como definir o estoque mínimo"
          opcoes={[
            { valor: "manual", rotulo: "Manual" },
            { valor: "automatico", rotulo: "Automático" },
          ]}
          valor={modo}
          onValor={onModo}
        />
      </div>
      {modo === "manual" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoQtd
              id="estoque-minimo"
              rotulo="Estoque mínimo"
              valor={minimo}
              onValor={(v) => {
                onMinimo(v);
                onErros(semErro("estoqueMinimo"));
              }}
              unidade={unidade}
              placeholder="Ex.: 5"
              erro={erros.estoqueMinimo}
            />
            <CampoQtd
              id="estoque-pedido"
              rotulo="Ponto de pedido"
              valor={pedido}
              onValor={(v) => {
                onPedido(v);
                onErros(semErro("pontoPedido"));
              }}
              unidade={unidade}
              placeholder="Ex.: 10"
              erro={erros.pontoPedido}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Estoque mínimo é o nível crítico. Ponto de pedido é quando comprar de novo.
          </p>
        </>
      ) : (
        <div className="flex flex-col gap-2 text-xs text-muted-foreground">
          <p>
            Calculado pelo consumo dos últimos {DIAS_CONSUMO} dias (saídas, perdas e vencidos):
            mínimo = {DIAS_MINIMO} dias de consumo; ponto de pedido = {DIAS_PEDIDO} dias.
          </p>
          {cadastro &&
            (cadastro.consumoDia > 0 ? (
              <p className="rounded-lg bg-card p-2 text-foreground">
                Consumo médio: {formatarQtd(Math.round(cadastro.consumoDia * 1000) / 1000)} {unidade}/dia ·
                mínimo {formatarQtd(Math.round(cadastro.consumoDia * DIAS_MINIMO * 1000) / 1000)} {unidade} ·
                pedido {formatarQtd(Math.round(cadastro.consumoDia * DIAS_PEDIDO * 1000) / 1000)} {unidade}
              </p>
            ) : (
              <p className="rounded-lg bg-card p-2">
                Ainda sem saídas nos últimos {DIAS_CONSUMO} dias: os avisos começam quando houver
                consumo.
              </p>
            ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------ Entrada (repor)

export function ModalEntrada({
  item,
  posicoes,
  responsaveis,
  onPosicaoCriada,
  onFechar,
  onConcluido,
}: {
  item: ItemEstoque & { cadastro: CadastroEstoque };
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  onPosicaoCriada: (p: Posicao) => void;
  onFechar: () => void;
  onConcluido: (titulo: string, descricao: string) => void;
}) {
  const c = item.cadastro;
  const un = unidadeCurta(item.unidade);
  const [data, setData] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoMovimento>("compra");
  const [qtd, setQtd] = useState("");
  const [lote, setLote] = useState("");
  const [validade, setValidade] = useState("");
  const [preco, setPreco] = useState(
    item.custoReferencia > 0
      ? item.custoReferencia.toLocaleString("pt-BR", { maximumFractionDigits: 6 })
      : "",
  );
  const [posicaoId, setPosicaoId] = useState<string | null>(c.posicaoId);
  const [pessoas, setPessoas] = useState<string[]>([]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const nQtd = numero(qtd);
  const nPreco = numero(preco);
  const compra = tipo === "compra";

  function enviar() {
    const e: Record<string, string> = {};
    if (!nQtd || nQtd <= 0) e.quantidade = "Informe a quantidade.";
    if (compra && (nPreco == null || nPreco < 0)) e.custoUnitario = "Informe o preço unitário.";
    if (Object.keys(e).length) return setErros(e);
    iniciar(async () => {
      const r = await registrarEntrada({
        itemId: c.itemId,
        tipo: tipo as "compra" | "ajuste_entrada",
        data: data ?? hojeBr(),
        quantidade: nQtd!,
        custoUnitario: compra ? nPreco : null,
        lote: lote.trim() || null,
        validade: validade || null,
        posicaoId,
        responsaveis: pessoas,
      });
      if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
        return;
      }
      onConcluido("Entrada registrada", `${formatarQtd(nQtd!)} ${un} de ${item.nome}`);
    });
  }

  return (
    <ModalBase
      tipo="entrada"
      icone={Plus}
      titulo="Adicionar ao estoque"
      descricao={item.nome}
      rotuloAcao="Adicionar ao estoque"
      salvando={salvando}
      desabilitado={!nQtd}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CaixaSaldo rotulo="Estoque atual" quantidade={c.quantidade} unidade={item.unidade} tom="entrada" />
      <CampoData rotulo="Data da movimentação" valor={data} onValor={setData} erro={erros.data} />
      <CampoModal id="entrada-tipo" rotulo="Tipo de entrada">
        <SelectNativo id="entrada-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoMovimento)}>
          {ENTRADAS.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </SelectNativo>
      </CampoModal>
      <CampoQtd
        id="entrada-qtd"
        rotulo="Quantidade *"
        valor={qtd}
        onValor={(v) => {
          setQtd(v);
          setErros(semErro("quantidade"));
        }}
        unidade={un}
        erro={erros.quantidade}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <CampoModal id="entrada-lote" rotulo="Lote" erro={erros.lote}>
          <div className="relative">
            <Tag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="entrada-lote"
              value={lote}
              maxLength={40}
              onChange={(e) => setLote(e.target.value)}
              placeholder="Ex.: LOT-001"
              className="pl-9"
            />
          </div>
        </CampoModal>
        <CampoModal id="entrada-validade" rotulo="Validade" erro={erros.validade}>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="entrada-validade"
              type="date"
              value={validade}
              onChange={(e) => setValidade(e.target.value)}
              className="pl-9"
            />
          </div>
        </CampoModal>
      </div>
      {compra ? (
        <CampoQtd
          id="entrada-preco"
          rotulo="Preço unitário *"
          descricao={`Preço por ${un === "un." ? "unidade" : un}, com até 6 casas (ex.: 0,045678). Já vem com o preço do cadastro do insumo.`}
          valor={preco}
          onValor={(v) => {
            setPreco(v);
            setErros(semErro("custoUnitario"));
          }}
          unidade={`R$/${un}`}
          casas={6}
          erro={erros.custoUnitario}
        />
      ) : (
        <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
          O ajuste entra pelo custo médio atual do estoque (ou pelo preço do insumo, se o estoque
          estiver zerado).
        </p>
      )}
      {compra && nQtd != null && nPreco != null && nQtd > 0 && (
        <p className="-mt-3 text-sm">
          Total da compra: <strong className="tabular-nums">{formatarMoeda(nQtd * nPreco)}</strong>
        </p>
      )}
      <CampoPosicao
        id="entrada-posicao"
        posicoes={posicoes}
        valor={posicaoId}
        onValor={setPosicaoId}
        onCriada={onPosicaoCriada}
        erro={erros.posicaoId}
      />
      <CampoResponsaveis responsaveis={responsaveis} valor={pessoas} onValor={setPessoas} />
    </ModalBase>
  );
}

// ------------------------------------------------------------ Baixa

function descricaoLote(l: Lote, posicoes: Map<string, string>, un: string) {
  return [
    l.lote ? `Lote ${l.lote}` : "Sem lote",
    l.validade ? `vence ${dataBr(l.validade)}` : null,
    l.posicaoId ? (posicoes.get(l.posicaoId) ?? null) : "sem posição",
    `${formatarQtd(l.quantidade)} ${un}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ModalBaixa({
  item,
  posicoes,
  responsaveis,
  titulo = "Baixa no estoque",
  tipos = BAIXAS,
  comPedido,
  onFechar,
  onConcluido,
}: {
  item: ItemComEstoque;
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  /** Preparações: "Consumir", com os tipos de consumo. */
  titulo?: string;
  tipos?: { valor: TipoMovimento; rotulo: string }[];
  /** Mostra o campo "ID do pedido" (produtos). */
  comPedido?: boolean;
  onFechar: () => void;
  onConcluido: (titulo: string, descricao: string) => void;
}) {
  const c = item.cadastro;
  const un = unidadeCurta(item.unidade);
  const nomePos = new Map(posicoes.map((p) => [p.id, p.nome]));
  const [data, setData] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [loteId, setLoteId] = useState(c.lotes[0]?.id ?? "");
  const [qtd, setQtd] = useState("");
  const [tipo, setTipo] = useState<TipoMovimento>("uso");
  const [pessoas, setPessoas] = useState<string[]>([]);
  const [pedido, setPedido] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const nQtd = numero(qtd);
  const disponivel = manual
    ? (c.lotes.find((l) => l.id === loteId)?.quantidade ?? 0)
    : c.quantidade;

  function enviar() {
    const e: Record<string, string> = {};
    if (!nQtd || nQtd <= 0) e.quantidade = "Informe a quantidade.";
    else if (nQtd > disponivel + 1e-9) e.quantidade = `Disponível: ${formatarQtd(disponivel)} ${un}.`;
    if (manual && !loteId) e.loteId = "Escolha o lote.";
    if (Object.keys(e).length) return setErros(e);
    iniciar(async () => {
      const r = await registrarBaixa({
        itemId: c.itemId,
        tipo: tipo as "uso",
        data: data ?? hojeBr(),
        quantidade: nQtd!,
        loteId: manual ? loteId : null,
        responsaveis: pessoas,
        pedido: comPedido ? pedido.trim() || null : null,
        observacao: observacao.trim() || null,
      });
      if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
        return;
      }
      onConcluido("Baixa registrada", `${formatarQtd(nQtd!)} ${un} de ${item.nome}`);
    });
  }

  return (
    <ModalBase
      tipo="excluir"
      icone={Minus}
      titulo={titulo}
      descricao={item.nome}
      rotuloAcao="Confirmar baixa"
      salvando={salvando}
      desabilitado={!nQtd || c.quantidade <= 0}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CaixaSaldo rotulo="Estoque disponível" quantidade={c.quantidade} unidade={item.unidade} />
      {c.quantidade <= 0 ? (
        <Aviso tipo="info">Sem saldo para dar baixa.</Aviso>
      ) : (
        <>
          <CampoData rotulo="Data da baixa" valor={data} onValor={setData} erro={erros.data} />
          <div className="flex flex-col gap-2 rounded-xl border p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Escolha do lote</span>
              <span className="flex items-center gap-2 text-xs font-medium">
                <span className={manual ? "text-muted-foreground" : "text-success"}>Automático</span>
                <Switch checked={manual} onCheckedChange={setManual} aria-label="Escolher o lote" />
                <span className={manual ? "text-foreground" : "text-muted-foreground"}>Manual</span>
              </span>
            </div>
            {manual ? (
              <>
                <SelectNativo
                  value={loteId}
                  onChange={(e) => {
                    setLoteId(e.target.value);
                    setErros(semErro("quantidade"));
                  }}
                  aria-label="Lote"
                  aria-invalid={Boolean(erros.loteId)}
                >
                  {c.lotes.map((l) => (
                    <option key={l.id} value={l.id}>
                      {descricaoLote(l, nomePos, un)}
                    </option>
                  ))}
                </SelectNativo>
                {erros.loteId && <p className="text-xs text-destructive">{erros.loteId}</p>}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Sai primeiro o que entrou primeiro (FIFO).
              </p>
            )}
          </div>
          <CampoQtd
            id="baixa-qtd"
            rotulo="Quantidade *"
            valor={qtd}
            onValor={(v) => {
              setQtd(v);
              setErros(semErro("quantidade"));
            }}
            unidade={un}
            erro={erros.quantidade}
          >
            <Button
              type="button"
              variant="outline"
              className="h-10 shrink-0"
              onClick={() => setQtd(textoQtd(Math.round(disponivel * 1000) / 1000))}
            >
              Tudo
            </Button>
          </CampoQtd>
          <CampoModal id="baixa-tipo" rotulo="Tipo de baixa">
            <SelectNativo id="baixa-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoMovimento)}>
              {tipos.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </SelectNativo>
          </CampoModal>
          <CampoResponsaveis responsaveis={responsaveis} valor={pessoas} onValor={setPessoas} />
          {comPedido && (
            <CampoModal id="baixa-pedido" rotulo="ID do pedido (opcional)" erro={erros.pedido}>
              <Input
                id="baixa-pedido"
                value={pedido}
                maxLength={40}
                onChange={(e) => setPedido(e.target.value)}
                placeholder="Ex.: PED-12345"
              />
            </CampoModal>
          )}
          <CampoModal id="baixa-obs" rotulo="Observações" erro={erros.observacao}>
            <CampoTexto id="baixa-obs" valor={observacao} onValor={setObservacao} />
          </CampoModal>
        </>
      )}
    </ModalBase>
  );
}

// ------------------------------------------------------------ Transferência

export function ModalTransferir({
  item,
  origemInicial,
  posicoes,
  onPosicaoCriada,
  onFechar,
  onConcluido,
}: {
  item: ItemComEstoque;
  /** Origem já escolhida (null = "Sem posição"); sem ela, a primeira com saldo. */
  origemInicial?: string | null;
  posicoes: Posicao[];
  onPosicaoCriada: (p: Posicao) => void;
  onFechar: () => void;
  onConcluido: (titulo: string, descricao: string) => void;
}) {
  const c = item.cadastro;
  const un = unidadeCurta(item.unidade);
  const nomePos = new Map(posicoes.map((p) => [p.id, p.nome]));
  // Saldo por posição (null = sem posição).
  const saldos = [...c.lotes.reduce((m, l) => {
    const k = l.posicaoId ?? "";
    return m.set(k, (m.get(k) ?? 0) + l.quantidade);
  }, new Map<string, number>())].map(([k, q]) => ({
    id: k || null,
    nome: k ? (nomePos.get(k) ?? "Posição") : "Sem posição",
    quantidade: q,
  }));
  const [origem, setOrigem] = useState<string | null>(
    origemInicial !== undefined && saldos.some((x) => x.id === origemInicial)
      ? origemInicial
      : (saldos[0]?.id ?? null),
  );
  // Saindo de "sem posição", o destino tem de ser uma posição.
  const destinoInicial = (o: string | null) =>
    o === null ? (posicoes[0]?.id ?? null) : null;
  const [destino, setDestino] = useState<string | null>(() => destinoInicial(origem));
  const [qtd, setQtd] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const naOrigem = saldos.find((s) => s.id === origem)?.quantidade ?? 0;
  const nQtd = numero(qtd);

  function enviar() {
    const e: Record<string, string> = {};
    if (!nQtd || nQtd <= 0) e.quantidade = "Informe a quantidade.";
    else if (nQtd > naOrigem + 1e-9) e.quantidade = `Na origem: ${formatarQtd(naOrigem)} ${un}.`;
    if (destino === origem) e.destinoId = "Escolha uma posição diferente da origem.";
    if (Object.keys(e).length) return setErros(e);
    iniciar(async () => {
      const r = await transferirEstoque({
        itemId: c.itemId,
        origemId: origem,
        destinoId: destino,
        quantidade: nQtd!,
        data: hojeBr(),
      });
      if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
        return;
      }
      onConcluido(
        "Transferência registrada",
        `${formatarQtd(nQtd!)} ${un} para ${destino ? (nomePos.get(destino) ?? "") : "sem posição"}`,
      );
    });
  }

  const semSaldo = c.quantidade <= 0;
  return (
    <ModalBase
      tipo="editar"
      icone={ArrowLeftRight}
      titulo="Transferir entre posições"
      descricao={item.nome}
      rotuloAcao="Confirmar transferência"
      salvando={salvando}
      desabilitado={semSaldo || !nQtd}
      semAcao={semSaldo}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      {semSaldo ? (
        <Aviso tipo="info">
          Sem saldo para transferir. Registre uma entrada com a posição definida primeiro.
        </Aviso>
      ) : (
        <>
          <CampoModal id="transf-origem" rotulo="De (origem)">
            <SelectNativo
              id="transf-origem"
              value={origem ?? ""}
              onChange={(e) => {
                const v = e.target.value || null;
                setOrigem(v);
                setDestino(destinoInicial(v));
                setErros({});
              }}
            >
              {saldos.map((s) => (
                <option key={s.id ?? ""} value={s.id ?? ""}>
                  {s.nome} ({formatarQtd(s.quantidade)} {un})
                </option>
              ))}
            </SelectNativo>
          </CampoModal>
          <CampoPosicao
            id="transf-destino"
            rotulo="Para (destino)"
            descricao="Para onde o item vai."
            posicoes={posicoes}
            excluir={origem}
            valor={destino}
            onValor={(v) => {
              setDestino(v);
              setErros(semErro("destinoId"));
            }}
            onCriada={onPosicaoCriada}
            semPosicao={origem === null ? null : "Sem posição"}
            erro={erros.destinoId}
          />
          <CampoQtd
            id="transf-qtd"
            rotulo="Quantidade *"
            valor={qtd}
            onValor={(v) => {
              setQtd(v);
              setErros(semErro("quantidade"));
            }}
            unidade={un}
            erro={erros.quantidade}
          >
            <Button
              type="button"
              variant="outline"
              className="h-10 shrink-0"
              onClick={() => setQtd(textoQtd(Math.round(naOrigem * 1000) / 1000))}
            >
              Tudo
            </Button>
          </CampoQtd>
        </>
      )}
    </ModalBase>
  );
}

// ------------------------------------------------------------ Detalhes

export function ModalDetalhes({
  item,
  posicoes,
  situacao,
  semLotes = "Sem saldo. Use Repor para registrar uma entrada.",
  onOrganizar,
  onConfigurar,
  onRemover,
  onFechar,
}: {
  item: ItemComEstoque;
  posicoes: Posicao[];
  /** Situação mostrada no cabeçalho (preparações têm as próprias). */
  situacao?: Situacao;
  /** Texto da lista de lotes vazia. */
  semLotes?: string;
  /** Abre a transferência a partir de "Sem posição" (aparece se houver saldo sem posição). */
  onOrganizar?: () => void;
  onConfigurar: () => void;
  onRemover: () => void;
  onFechar: () => void;
}) {
  const c = item.cadastro;
  const un = unidadeCurta(item.unidade);
  const nomePos = new Map(posicoes.map((p) => [p.id, p.nome]));
  const s = SITUACOES[situacao ?? situacaoDe(c)];
  const semPosicao = c.lotes.filter((l) => !l.posicaoId).reduce((t, l) => t + l.quantidade, 0);
  const [movimentos, setMovimentos] = useState<MovimentoLista[] | null>(null);

  useEffect(() => {
    let ativo = true;
    listarMovimentos(c.itemId).then((m) => ativo && setMovimentos(m));
    return () => {
      ativo = false;
    };
  }, [c.itemId]);

  const dados = [
    { rotulo: "Saldo", valor: `${formatarQtd(c.quantidade)} ${un}` },
    { rotulo: "Valor em estoque", valor: formatarMoeda(c.valor) },
    {
      rotulo: "Custo médio",
      valor: c.quantidade > 0 ? `${formatarCustoUnitario(c.valor / c.quantidade)}/${un}` : "—",
    },
    {
      rotulo: c.minimoModo === "automatico" ? "Mín. / pedido (automático)" : "Mín. / pedido",
      valor:
        c.minimo == null && c.pontoPedido == null
          ? "Não definido"
          : `${c.minimo != null ? formatarQtd(c.minimo) : "—"} / ${c.pontoPedido != null ? formatarQtd(c.pontoPedido) : "—"} ${un}`,
    },
  ];

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-2xl"
      >
        <ModalCabecalho
          tipo="editar"
          icone={Settings2}
          titulo={item.nome}
          descricao={`${item.categoria} · ${s.rotulo}`}
        />
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {dados.map((d) => (
              <div key={d.rotulo} className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">{d.rotulo}</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{d.valor}</dd>
              </div>
            ))}
          </dl>

          {onOrganizar && semPosicao > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-highlight/40 bg-highlight-soft/60 p-4 sm:flex-row sm:items-center">
              <MapPinOff className="size-6 shrink-0 text-highlight-strong" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Estoque sem posição</p>
                <p className="text-xs text-muted-foreground">
                  {formatarQtd(semPosicao)} {un} guardados sem lugar definido. Escolha uma posição para
                  saber onde encontrar.
                </p>
              </div>
              <Button type="button" variant="highlight" onClick={onOrganizar} className="shrink-0">
                <MapPin data-icon="inline-start" />
                Organizar
              </Button>
            </div>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Lotes em estoque</h3>
            {c.lotes.length ? (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Lote</th>
                      <th className="px-3 py-2 font-medium">Validade</th>
                      <th className="px-3 py-2 font-medium">Posição</th>
                      <th className="px-3 py-2 text-right font-medium">Qtd.</th>
                      <th className="px-3 py-2 text-right font-medium">Custo/{un}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.lotes.map((l) => {
                      const dias = l.validade ? diasAte(l.validade) : null;
                      return (
                        <tr key={l.id} className="border-t">
                          <td className="px-3 py-2">{l.lote ?? "—"}</td>
                          <td
                            className={cn(
                              "px-3 py-2 whitespace-nowrap",
                              dias != null && dias < 0 && "font-semibold text-destructive",
                              dias != null && dias >= 0 && dias <= 7 && "font-semibold text-amber-700",
                            )}
                          >
                            {l.validade ? dataBr(l.validade) : "—"}
                          </td>
                          <td className="px-3 py-2">
                            {l.posicaoId ? (nomePos.get(l.posicaoId) ?? "—") : "Sem posição"}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatarQtd(l.quantidade)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatarCustoUnitario(l.custoUnitario)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                {semLotes}
              </p>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Últimas movimentações</h3>
            {movimentos === null ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" /> Carregando...
              </p>
            ) : movimentos.length ? (
              <ul className="flex flex-col divide-y rounded-xl border">
                {movimentos.map((m) => {
                  const entrada = ehEntrada(m.tipo);
                  const transf = m.tipo === "transferencia";
                  return (
                    <li key={m.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                      <span
                        className={cn(
                          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                          transf
                            ? "bg-primary-soft text-primary"
                            : entrada
                              ? "bg-success/10 text-success"
                              : "bg-destructive/10 text-destructive",
                        )}
                      >
                        {transf ? (
                          <ArrowLeftRight className="size-4" />
                        ) : entrada ? (
                          <Plus className="size-4" />
                        ) : (
                          <Minus className="size-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {ROTULO_MOVIMENTO[m.tipo]}{" "}
                          <span className="tabular-nums">
                            {transf ? "" : entrada ? "+" : "−"}
                            {formatarQtd(m.quantidade)} {un}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {[
                            dataBr(m.data),
                            m.lote ? `lote ${m.lote}` : null,
                            transf
                              ? `${m.origem ?? "sem posição"} → ${m.destino ?? "sem posição"}`
                              : null,
                            m.responsaveis.length ? m.responsaveis.join(", ") : null,
                            m.observacao,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatarMoeda(m.quantidade * m.custoUnitario)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma movimentação ainda.</p>
            )}
          </section>
        </div>
        <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onRemover}
            className="h-11 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
          >
            Remover do estoque
          </Button>
          <Button type="button" size="lg" className="h-11" onClick={onConfigurar}>
            <Settings2 data-icon="inline-start" />
            Configurar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
