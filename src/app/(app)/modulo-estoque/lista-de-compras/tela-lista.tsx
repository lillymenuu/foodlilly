"use client";

import { useLayoutEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChefHat,
  CircleAlert,
  ClipboardCopy,
  Factory,
  FileSpreadsheet,
  FileText,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { CampoData } from "@/components/campo-data";
import { CampoModal } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatarMoeda, mascaraMoeda, paraNumero, paraTexto } from "@/lib/numero-br";
import { normalizar, plural } from "@/lib/texto";

import { CampoResponsaveis } from "../_comum/campos";
import { ModalBase } from "../_comum/modais";
import { formatarQtd, hojeBr, unidadeCurta, type Posicao, type Responsavel, type Unidade } from "../_comum/tipos";

import { concluirCompras, criarAvulso, excluirAvulso, marcarAvulso, recomecarLista, salvarEscolha } from "./actions";
import type { DadosLista } from "./dados";
import {
  montarLista,
  porCategoria,
  textoCompra,
  textoEmbalagem,
  textoQuantidade,
  textoWhatsapp,
  type EscolhaLista,
  type InsumoCompra,
  type ItemLista,
  type Lista,
} from "./tipos";

type Modal = "adicionar" | "concluir" | "compartilhar" | null;
type CamposEscolha = Partial<Pick<EscolhaLista, "comprado" | "embalagens" | "removido" | "incluido">>;

const SELO: Record<ItemLista["motivo"], { rotulo: string; classe: string } | null> = {
  critico: { rotulo: "Crítico", classe: "bg-destructive/10 text-destructive" },
  atencao: { rotulo: "Atenção", classe: "bg-highlight-soft text-highlight-foreground" },
  incluido: { rotulo: "Adicionado", classe: "bg-primary-soft text-primary" },
  avulso: null,
};

export function TelaListaCompras(dados: DadosLista) {
  const { insumos, produzir, posicoes, responsaveis, negocio } = dados;
  // As escolhas mudam na hora na tela (marcar no mercado não espera o servidor).
  // Quando o servidor manda dados novos (refresh ou navegação), eles valem.
  const [origem, setOrigem] = useState(dados.escolhas);
  const [escolhas, setEscolhas] = useState(dados.escolhas);
  if (origem !== dados.escolhas) {
    setOrigem(dados.escolhas);
    setEscolhas(dados.escolhas);
  }
  const [aba, setAba] = useState<"comprar" | "produzir">("comprar");
  const [busca, setBusca] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [verRemovidos, setVerRemovidos] = useState(false);
  const [, iniciar] = useTransition();

  useLayoutEffect(() => () => setModal(null), []);

  const lista = useMemo(() => montarLista(insumos, escolhas), [insumos, escolhas]);
  const termo = normalizar(busca);
  const visiveis = termo ? lista.itens.filter((i) => normalizar(i.nome).includes(termo)) : lista.itens;
  const grupos = porCategoria(visiveis);

  /** Muda a escolha na tela e grava; se der erro, desfaz. */
  function escolher(insumoId: string, campos: CamposEscolha) {
    const antes = escolhas;
    setEscolhas((atual) => {
      const existe = atual.find((e) => e.insumoId === insumoId);
      if (existe) return atual.map((e) => (e === existe ? { ...e, ...campos } : e));
      return [
        ...atual,
        {
          id: `novo-${insumoId}`,
          insumoId,
          nome: null,
          detalhe: null,
          embalagens: null,
          comprado: false,
          removido: false,
          incluido: false,
          ...campos,
        },
      ];
    });
    iniciar(async () => {
      const r = await salvarEscolha({ insumoId, ...campos });
      if (!r.ok) {
        setEscolhas(antes);
        notificar.erro("Não foi possível salvar", r.mensagem);
      }
    });
  }

  function marcar(item: ItemLista) {
    if (item.insumo) return escolher(item.insumo.insumoId, { comprado: !item.comprado });
    const escolhaId = item.escolhaId!;
    const antes = escolhas;
    setEscolhas((atual) => atual.map((e) => (e.id === escolhaId ? { ...e, comprado: !item.comprado } : e)));
    iniciar(async () => {
      const r = await marcarAvulso(escolhaId, !item.comprado);
      if (!r.ok) {
        setEscolhas(antes);
        notificar.erro("Não foi possível salvar", r.mensagem);
      }
    });
  }

  function tirar(item: ItemLista) {
    if (item.insumo) {
      // Incluído à mão sai de vez; sugerido vai para "Fora da lista".
      escolher(item.insumo.insumoId, item.motivo === "incluido" ? { incluido: false, comprado: false } : { removido: true, comprado: false });
      return;
    }
    const escolhaId = item.escolhaId!;
    setEscolhas((atual) => atual.filter((e) => e.id !== escolhaId));
    iniciar(async () => {
      const r = await excluirAvulso(escolhaId);
      if (!r.ok) notificar.erro("Não foi possível excluir", r.mensagem);
    });
  }

  function recomecar() {
    notificar.confirmar({
      id: "recomecar-lista",
      mensagem: "Recomeçar a lista?",
      descricao: "Apaga as marcações, os ajustes de quantidade e os itens avulsos. O estoque não muda.",
      confirmar: "Recomeçar",
      aoConfirmar: () =>
        iniciar(async () => {
          const r = await recomecarLista();
          if (r.ok) notificar.sucesso("Lista recomeçada", "A sugestão foi montada de novo pelo estoque.");
          else notificar.erro("Não foi possível recomeçar", r.mensagem);
        }),
    });
  }

  const pendentes = lista.itens.length - lista.comprados;
  const progresso = lista.itens.length ? lista.comprados / lista.itens.length : 0;

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
              <ShoppingCart className="size-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Lista de compras</h1>
              <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/85">
                Montada pelo estoque: o que está abaixo do ponto de pedido, em embalagens. Marque no mercado e
                registre tudo no estoque de uma vez ao voltar.
              </p>
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="lg"
              className="h-11 border-white/15 bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-primary-foreground"
              onClick={() => setModal("compartilhar")}
              disabled={!lista.itens.length}
            >
              <Share2 data-icon="inline-start" />
              Compartilhar
            </Button>
            <Button variant="highlight" size="lg" className="h-11" onClick={() => setModal("adicionar")}>
              <Plus data-icon="inline-start" />
              Adicionar
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label="Lista" className="flex gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/15">
            {(
              [
                ["comprar", "Comprar", ShoppingCart, lista.itens.length],
                ["produzir", "Para produzir", Factory, produzir.length],
              ] as const
            ).map(([valor, rotulo, Icone, n]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={aba === valor}
                onClick={() => setAba(valor)}
                className={cn(
                  "flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:flex-none",
                  aba === valor ? "bg-white text-primary shadow-sm" : "text-primary-foreground/85 hover:bg-white/10",
                )}
              >
                <Icone className="size-4" />
                {rotulo}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    aba === valor ? "bg-primary-soft text-primary" : "bg-white/15",
                  )}
                >
                  {n}
                </span>
              </button>
            ))}
          </div>
          {aba === "comprar" && lista.itens.length > 0 && (
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-primary-foreground/70" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar na lista..."
                aria-label="Buscar na lista"
                className="h-10 border-white/15 bg-white/10 pl-9 text-primary-foreground placeholder:text-primary-foreground/70"
              />
            </div>
          )}
        </div>
      </section>

      {aba === "produzir" ? (
        <ParaProduzir itens={produzir} />
      ) : !lista.itens.length ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-success/10 text-success">
            <PackageCheck className="size-6" />
          </span>
          <div>
            <h2 className="font-semibold">Nada para comprar agora</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Nenhum insumo do estoque está abaixo do ponto de pedido. Os itens entram aqui sozinhos quando o
              saldo baixar; se precisar, adicione um item à mão.
            </p>
          </div>
          <Button variant="outline" onClick={() => setModal("adicionar")}>
            <Plus data-icon="inline-start" />
            Adicionar item
          </Button>
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">
                  {lista.comprados} de {plural(lista.itens.length, "item comprado", "itens comprados")}
                </p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  Estimado <span className="font-semibold text-foreground">{formatarMoeda(lista.total)}</span>
                </p>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={Math.round(progresso * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Itens comprados"
              >
                <div
                  className="h-full rounded-full bg-success transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${progresso * 100}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {pendentes ? `Faltam ${plural(pendentes, "item", "itens")}` : "Tudo no carrinho!"}
                {lista.comprados > 0 && ` · marcados: ${formatarMoeda(lista.totalComprados)}`}
              </p>
            </div>
            <div className="hidden shrink-0 gap-2 sm:flex">
              <Button variant="outline" size="lg" className="h-11" onClick={recomecar} title="Recomeçar a lista">
                <RotateCcw data-icon="inline-start" />
                Recomeçar
              </Button>
              <Button
                size="lg"
                className="h-11 bg-success text-white hover:bg-success/90"
                disabled={!lista.comprados}
                onClick={() => setModal("concluir")}
              >
                <PackageCheck data-icon="inline-start" />
                Concluir compras
              </Button>
            </div>
          </section>

          {!grupos.length && (
            <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-sm text-muted-foreground">
              Nenhum item da lista com “{busca}”.
            </p>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {grupos.map(([categoria, itens]) => (
              <section key={categoria} className="overflow-hidden rounded-2xl border bg-card">
                <header className="flex items-center justify-between gap-3 border-b bg-muted/40 px-5 py-3">
                  <h2 className="font-semibold">{categoria}</h2>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {itens.filter((i) => i.comprado).length}/{itens.length}
                  </span>
                </header>
                <ul className="divide-y">
                  {itens.map((i) => (
                    <LinhaItem
                      key={i.chave}
                      item={i}
                      onMarcar={() => marcar(i)}
                      onTirar={() => tirar(i)}
                      onEmbalagens={(n) => i.insumo && escolher(i.insumo.insumoId, { embalagens: n })}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {lista.removidos.length > 0 && (
            <section className="rounded-2xl border bg-card">
              <button
                type="button"
                onClick={() => setVerRemovidos((v) => !v)}
                aria-expanded={verRemovidos}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span>
                  Fora da lista <span className="text-muted-foreground">({lista.removidos.length})</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {verRemovidos ? "Esconder" : "Sugeridos que você tirou"}
                </span>
              </button>
              {verRemovidos && (
                <ul className="divide-y border-t">
                  {lista.removidos.map((i) => (
                    <li key={i.chave} className="flex items-center gap-3 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{i.nome}</p>
                        <p className="text-xs text-muted-foreground">
                          {i.insumo && textoCompra(i.sugeridas, i.insumo.volume, i.insumo.unidade)} · {i.categoria}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => i.insumo && escolher(i.insumo.insumoId, { removido: false })}
                      >
                        <Undo2 data-icon="inline-start" />
                        Voltar para a lista
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Barra fixa no celular: progresso + concluir sempre à mão no mercado. */}
          <div className="h-20 sm:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur sm:hidden">
            <Button variant="outline" size="icon-lg" className="size-11" onClick={recomecar} aria-label="Recomeçar a lista">
              <RotateCcw />
            </Button>
            <Button
              size="lg"
              className="h-11 flex-1 bg-success text-white hover:bg-success/90"
              disabled={!lista.comprados}
              onClick={() => setModal("concluir")}
            >
              <PackageCheck data-icon="inline-start" />
              Concluir ({lista.comprados}/{lista.itens.length})
            </Button>
          </div>
        </>
      )}

      {modal === "adicionar" && (
        <ModalAdicionar
          insumos={insumos}
          lista={lista}
          onIncluir={(insumoId) => {
            escolher(insumoId, { incluido: true, removido: false });
            setModal(null);
            notificar.sucesso("Item adicionado", "Ele entrou na lista de compras.");
          }}
          onFechar={() => setModal(null)}
        />
      )}
      {modal === "concluir" && (
        <ModalConcluir
          lista={lista}
          posicoes={posicoes}
          responsaveis={responsaveis}
          onFechar={() => setModal(null)}
        />
      )}
      {modal === "compartilhar" && (
        <ModalCompartilhar lista={lista} negocio={negocio} onFechar={() => setModal(null)} />
      )}
    </>
  );
}

function LinhaItem({
  item: i,
  onMarcar,
  onTirar,
  onEmbalagens,
}: {
  item: ItemLista;
  onMarcar: () => void;
  onTirar: () => void;
  onEmbalagens: (n: number | null) => void;
}) {
  const selo = SELO[i.motivo];
  const u = i.insumo?.unidade;
  const saldo = i.insumo?.cadastro?.quantidade ?? 0;
  return (
    <li className={cn("flex flex-col gap-3 px-4 py-3.5 sm:px-5", i.comprado && "bg-muted/30")}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={i.comprado}
          aria-label={`${i.comprado ? "Desmarcar" : "Marcar"} ${i.nome}`}
          onClick={onMarcar}
          className={cn(
            "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
            i.comprado ? "border-success bg-success text-white" : "border-input hover:border-primary",
          )}
        >
          {i.comprado && <Check className="size-4" strokeWidth={3} />}
        </button>
        <button type="button" onClick={onMarcar} className="min-w-0 flex-1 text-left focus-visible:outline-none">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("font-medium", i.comprado && "text-muted-foreground line-through")}>{i.nome}</span>
            {selo && !i.comprado && (
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", selo.classe)}>{selo.rotulo}</span>
            )}
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {i.insumo
              ? i.semLimites
                ? "Zerado e sem mínimo definido: ajuste a quantidade"
                : i.falta != null
                  ? `Saldo ${textoQuantidade(saldo, u!)} · faltam ${textoQuantidade(i.falta, u!)}`
                  : i.insumo.cadastro
                    ? `Saldo ${textoQuantidade(saldo, u!)}`
                    : "Ainda sem estoque"
              : (i.detalhe ?? "Item avulso")}
          </span>
        </button>
        <button
          type="button"
          onClick={onTirar}
          aria-label={`Tirar ${i.nome} da lista`}
          title="Tirar da lista"
          className="rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="size-4" />
        </button>
      </div>

      {i.insumo && (
        <div className="flex flex-wrap items-center justify-between gap-2 pl-10">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEmbalagens(Math.max(1, i.embalagens - 1))}
              disabled={i.embalagens <= 1}
              aria-label="Menos uma embalagem"
              className="flex size-8 items-center justify-center rounded-lg border transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="min-w-24 px-2 text-center text-sm font-semibold tabular-nums">
              {textoCompra(i.embalagens, i.insumo.volume, i.insumo.unidade)}
            </span>
            <button
              type="button"
              onClick={() => onEmbalagens(i.embalagens + 1)}
              aria-label="Mais uma embalagem"
              className="flex size-8 items-center justify-center rounded-lg border transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Plus className="size-3.5" />
            </button>
            {i.ajustado && i.embalagens !== i.sugeridas && (
              <button
                type="button"
                onClick={() => onEmbalagens(null)}
                className="ml-1 text-xs text-primary underline-offset-2 hover:underline"
              >
                sugerido: {formatarQtd(i.sugeridas)}
              </button>
            )}
          </div>
          <span className="text-sm text-muted-foreground tabular-nums">
            {i.estimado != null ? formatarMoeda(i.estimado) : "Sem preço"}
          </span>
        </div>
      )}
    </li>
  );
}

function ParaProduzir({ itens }: { itens: DadosLista["produzir"] }) {
  if (!itens.length)
    return (
      <section className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-success/10 text-success">
          <ChefHat className="size-6" />
        </span>
        <div>
          <h2 className="font-semibold">Nada para produzir agora</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Preparações e produtos aparecem aqui quando ficam abaixo do mínimo definido em Configurar.
          </p>
        </div>
      </section>
    );
  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <header className="border-b bg-muted/40 px-5 py-3">
        <h2 className="font-semibold">Abaixo do mínimo</h2>
        <p className="text-xs text-muted-foreground">Produza para voltar ao ponto de pedido. A produção já baixa os insumos.</p>
      </header>
      <ul className="divide-y">
        {itens.map((f) => {
          const Icone: LucideIcon = f.tipo === "produto" ? ShoppingBag : ChefHat;
          return (
            <li key={f.fichaId} className="flex items-center gap-3 px-5 py-3.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icone className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{f.nome}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                      f.situacao === "critico" ? "bg-destructive/10 text-destructive" : "bg-highlight-soft text-highlight-foreground",
                    )}
                  >
                    {f.situacao === "critico" ? "Crítico" : "Atenção"}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {f.tipo === "produto" ? "Produto" : "Preparação"} · saldo {formatarQtd(f.saldo)} un.
                  {f.falta != null && ` · produzir ${formatarQtd(Math.ceil(f.falta))} un.`}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                render={<Link href={f.tipo === "produto" ? "/modulo-estoque/produtos" : "/modulo-estoque/preparacoes"} />}
              >
                Produzir
                <ArrowUpRight data-icon="inline-end" />
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ModalAdicionar({
  insumos,
  lista,
  onIncluir,
  onFechar,
}: {
  insumos: InsumoCompra[];
  lista: Lista;
  onIncluir: (insumoId: string) => void;
  onFechar: () => void;
}) {
  const [modo, setModo] = useState<"insumo" | "avulso">("insumo");
  const [busca, setBusca] = useState("");
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [detalhe, setDetalhe] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, iniciar] = useTransition();

  const naLista = new Set(lista.itens.flatMap((i) => (i.insumo ? [i.insumo.insumoId] : [])));
  const termo = normalizar(busca);
  const opcoes = insumos
    .filter((i) => !naLista.has(i.insumoId) && (!termo || normalizar(i.nome).includes(termo)))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, 50);

  function enviar() {
    if (modo === "insumo") {
      if (escolhido) onIncluir(escolhido);
      return;
    }
    iniciar(async () => {
      const r = await criarAvulso({ nome, detalhe });
      if (!r.ok) {
        setErros(r.erros ?? {});
        if (!r.erros) notificar.erro("Não foi possível adicionar", r.mensagem);
        return;
      }
      notificar.sucesso("Item adicionado", `${nome.trim()} entrou na lista.`);
      onFechar();
    });
  }

  return (
    <ModalBase
      tipo="novo"
      icone={Plus}
      titulo="Adicionar à lista"
      descricao="Um insumo do cadastro ou um item avulso, fora do estoque."
      rotuloAcao="Adicionar"
      iconeAcao={Plus}
      salvando={salvando}
      desabilitado={modo === "insumo" ? !escolhido : !nome.trim()}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(
          [
            ["insumo", "Insumo do cadastro"],
            ["avulso", "Item avulso"],
          ] as const
        ).map(([v, r]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={modo === v}
            onClick={() => setModo(v)}
            className={cn(
              "h-9 rounded-lg text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              modo === v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {r}
          </button>
        ))}
      </div>

      {modo === "insumo" ? (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar insumo..."
              aria-label="Buscar insumo"
              className="h-10 pl-9"
            />
          </div>
          <ul className="max-h-72 divide-y overflow-y-auto rounded-xl border">
            {!opcoes.length && (
              <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                {termo ? "Nenhum insumo com esse nome fora da lista." : "Todos os insumos já estão na lista."}
              </li>
            )}
            {opcoes.map((i) => (
              <li key={i.insumoId}>
                <button
                  type="button"
                  onClick={() => setEscolhido(i.insumoId)}
                  aria-pressed={escolhido === i.insumoId}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors focus-visible:bg-muted focus-visible:outline-none",
                    escolhido === i.insumoId ? "bg-primary-soft" : "hover:bg-muted/60",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{i.nome}</span>
                    <span className="block text-xs text-muted-foreground">
                      {i.categoria} · embalagem de {textoEmbalagem(i.volume, i.unidade)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {i.cadastro ? `${formatarQtd(i.cadastro.quantidade)} ${unidadeCurta(i.unidade)}` : "Sem estoque"}
                  </span>
                  {escolhido === i.insumoId && <Check className="size-4 text-primary" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <CampoModal id="avulso-nome" rotulo="Nome" erro={erros.nome}>
            <Input
              id="avulso-nome"
              value={nome}
              maxLength={80}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Papel toalha"
              aria-invalid={Boolean(erros.nome)}
              className="h-10"
            />
          </CampoModal>
          <CampoModal id="avulso-detalhe" rotulo="Quantidade (opcional)" erro={erros.detalhe}>
            <Input
              id="avulso-detalhe"
              value={detalhe}
              maxLength={60}
              onChange={(e) => setDetalhe(e.target.value)}
              placeholder="Ex.: 2 rolos"
              className="h-10"
            />
          </CampoModal>
          <p className="text-xs text-muted-foreground">
            Item avulso não entra no estoque: ao concluir as compras, ele só sai da lista.
          </p>
        </>
      )}
    </ModalBase>
  );
}

type LinhaConcluir = {
  insumoId: string;
  nome: string;
  volume: number;
  unidade: Unidade;
  precoRef: number;
  embalagens: string;
  preco: string;
  validade: string;
};

function ModalConcluir({
  lista,
  posicoes,
  responsaveis,
  onFechar,
}: {
  lista: Lista;
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  onFechar: () => void;
}) {
  const marcados = lista.itens.filter((i) => i.comprado);
  const avulsos = marcados.filter((i) => !i.insumo);
  const [linhas, setLinhas] = useState<LinhaConcluir[]>(() =>
    marcados.flatMap((i) =>
      i.insumo
        ? [
            {
              insumoId: i.insumo.insumoId,
              nome: i.nome,
              volume: i.insumo.volume,
              unidade: i.insumo.unidade,
              precoRef: i.insumo.preco,
              embalagens: paraTexto(i.embalagens),
              preco: paraTexto(i.insumo.preco, 2),
              validade: "",
            },
          ]
        : [],
    ),
  );
  const [data, setData] = useState(hojeBr());
  const [posicao, setPosicao] = useState("");
  const [pessoas, setPessoas] = useState<string[]>([]);
  const [atualizarPrecos, setAtualizarPrecos] = useState(false);
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const valores = linhas.map((l) => ({ qtd: paraNumero(l.embalagens), preco: paraNumero(l.preco) }));
  const total = valores.reduce((s, v) => s + (v.qtd && v.preco ? v.qtd * v.preco : 0), 0);
  const invalida = valores.findIndex((v) => !v.qtd || v.qtd <= 0 || Number.isNaN(v.qtd) || v.preco == null || Number.isNaN(v.preco));
  const precoMudou = linhas.some((l, n) => l.volume > 0 && valores[n].preco != null && Math.abs((valores[n].preco ?? 0) - l.precoRef) > 0.004);

  const mudar = (n: number, campos: Partial<LinhaConcluir>) =>
    setLinhas((atual) => atual.map((l, i) => (i === n ? { ...l, ...campos } : l)));

  function enviar() {
    if (invalida >= 0) {
      setErro(`Confira a quantidade e o preço de ${linhas[invalida].nome}.`);
      return;
    }
    setErro(undefined);
    iniciar(async () => {
      const r = await concluirCompras({
        data,
        posicaoId: posicao === "" ? undefined : posicao === "sem" ? null : posicao,
        responsaveis: pessoas,
        atualizarPrecos,
        itens: linhas.map((l, n) => ({
          insumoId: l.insumoId,
          embalagens: valores[n].qtd!,
          preco: valores[n].preco!,
          validade: l.validade || null,
        })),
        avulsos: avulsos.map((a) => a.escolhaId!),
      });
      if (!r.ok) {
        setErro(r.mensagem);
        return;
      }
      if (r.falhas.length) notificar.erro("Alguns itens não entraram", `${r.falhas.join(", ")}: continuam marcados na lista.`);
      notificar.sucesso(
        "Compras registradas",
        r.registrados
          ? `${plural(r.registrados, "item entrou", "itens entraram")} no estoque · ${formatarMoeda(r.total)}.`
          : "Os itens avulsos saíram da lista.",
      );
      onFechar();
    });
  }

  return (
    <ModalBase
      tipo="entrada"
      icone={PackageCheck}
      titulo="Concluir compras"
      descricao="Confira o que veio e quanto pagou: tudo entra no estoque como compra."
      rotuloAcao={`Registrar ${formatarMoeda(total)}`}
      iconeAcao={PackageCheck}
      salvando={salvando}
      erroGeral={erro}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      {linhas.length > 0 && (
        <ul className="flex flex-col gap-3">
          {linhas.map((l, n) => {
            const sub = valores[n].qtd && valores[n].preco ? valores[n].qtd! * valores[n].preco! : 0;
            const emb = l.volume > 0 ? textoEmbalagem(l.volume, l.unidade) : unidadeCurta(l.unidade);
            return (
              <li key={l.insumoId} className="flex flex-col gap-2.5 rounded-xl border p-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate font-medium">{l.nome}</p>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{formatarMoeda(sub)}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Embalagens ({emb})</span>
                    <Input
                      inputMode="decimal"
                      value={l.embalagens}
                      onChange={(e) => mudar(n, { embalagens: e.target.value.replace(/[^\d,]/g, "") })}
                      className="h-9"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Preço por embalagem</span>
                    <Input
                      inputMode="numeric"
                      value={l.preco ? `R$ ${l.preco}` : ""}
                      onChange={(e) => mudar(n, { preco: mascaraMoeda(e.target.value) })}
                      className="h-9"
                    />
                  </label>
                  <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                    <span className="text-xs text-muted-foreground">Validade (opcional)</span>
                    <CampoData value={l.validade} onChange={(e) => mudar(n, { validade: e.target.value })} className="h-9" />
                  </label>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {avulsos.length > 0 && (
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          Saem da lista (avulsos, fora do estoque): {avulsos.map((a) => a.nome).join(", ")}.
        </p>
      )}

      {linhas.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoModal id="concluir-data" rotulo="Data da compra">
              <CampoData id="concluir-data" value={data} max={hojeBr()} onChange={(e) => setData(e.target.value)} className="h-10" />
            </CampoModal>
            <CampoModal id="concluir-posicao" rotulo="Guardar em">
              <SelectNativo id="concluir-posicao" value={posicao} onChange={(e) => setPosicao(e.target.value)}>
                <option value="">Posição padrão de cada item</option>
                <option value="sem">Sem posição</option>
                {posicoes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </SelectNativo>
            </CampoModal>
          </div>
          <CampoResponsaveis responsaveis={responsaveis} valor={pessoas} onValor={setPessoas} />
          {precoMudou && (
            <label className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary-soft/50 p-3.5 text-sm">
              <input
                type="checkbox"
                checked={atualizarPrecos}
                onChange={(e) => setAtualizarPrecos(e.target.checked)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                <span className="font-medium">Atualizar o preço no Precificar</span>
                <span className="block text-xs text-muted-foreground">
                  Alguns preços pagos são diferentes do cadastro. Marque para usar o novo preço nas fichas técnicas.
                </span>
              </span>
            </label>
          )}
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <CircleAlert className="size-3.5 shrink-0" />
            Cada item vira um lote novo no Estoque de insumos, com o custo pago.
          </p>
        </>
      )}
    </ModalBase>
  );
}

function ModalCompartilhar({ lista, negocio, onFechar }: { lista: Lista; negocio: string; onFechar: () => void }) {
  const [gerando, iniciar] = useTransition();
  const texto = textoWhatsapp(lista, negocio);

  function copiar() {
    navigator.clipboard
      .writeText(texto)
      .then(() => notificar.sucesso("Lista copiada", "Cole no aplicativo que quiser."))
      .catch(() => notificar.erro("Não foi possível copiar", "Tente o WhatsApp ou o PDF."));
  }

  function baixar(formato: "pdf" | "excel") {
    iniciar(async () => {
      try {
        const { relatorioDaLista } = await import("./arquivo");
        const r = relatorioDaLista(lista);
        if (formato === "pdf") await (await import("../controle-estoque/pdf")).gerarPdf(r, negocio);
        else await (await import("../controle-estoque/excel")).gerarExcel(r, negocio);
        onFechar();
      } catch {
        notificar.erro("Não foi possível gerar o arquivo", "Tente novamente.");
      }
    });
  }

  const opcao =
    "flex items-center gap-3 rounded-xl border p-4 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50";
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <ModalCabecalho tipo="editar" icone={Share2} titulo="Compartilhar a lista" descricao="Para quem vai às compras ou para imprimir." />
        <div className="grid gap-2 p-5 sm:p-6">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={opcao}
            onClick={onFechar}
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-success/10 text-success">
              <Share2 className="size-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">Enviar pelo WhatsApp</span>
              <span className="block text-xs text-muted-foreground">Lista por categoria, pronta para mandar</span>
            </span>
          </a>
          <button type="button" onClick={copiar} className={opcao}>
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <ClipboardCopy className="size-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">Copiar texto</span>
              <span className="block text-xs text-muted-foreground">Para colar em qualquer aplicativo</span>
            </span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => baixar("pdf")} disabled={gerando} className={opcao}>
              <FileText className="size-5 text-destructive" />
              <span className="text-sm font-semibold">PDF</span>
            </button>
            <button type="button" onClick={() => baixar("excel")} disabled={gerando} className={opcao}>
              <FileSpreadsheet className="size-5 text-success" />
              <span className="text-sm font-semibold">Excel</span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
