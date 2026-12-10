"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  Minus,
  Package,
  Plus,
  Rows3,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { cn } from "cn";

import { BannerCadastro, ModalExcluir, VazioCadastro } from "@/components/cadastro";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { formatarMoeda, formatarPercentual } from "@/lib/numero-br";
import { compararNome, normalizar, plural } from "@/lib/texto";

import { removerDoEstoque } from "./actions";
import { ModalBaixa, ModalCadastro, ModalDetalhes, ModalEntrada, ModalTransferir } from "./modais";
import {
  diasAte,
  formatarCustoUnitario,
  formatarQtd,
  nivelDe,
  nomeUnidade,
  proximaValidade,
  situacaoDe,
  SITUACOES,
  unidadeCurta,
  type CadastroEstoque,
  type ItemEstoque,
  type Posicao,
  type Responsavel,
  type Situacao,
} from "./tipos";

type Cadastrado = ItemEstoque & { cadastro: CadastroEstoque };
const cadastrado = (i: ItemEstoque): i is Cadastrado => i.cadastro !== null;

const ordens = {
  situacao: "Situação (repor primeiro)",
  "nome-asc": "Nome (A–Z)",
  "maior-valor": "Maior valor em estoque",
  categoria: "Categoria",
};
type Ordem = keyof typeof ordens;
type Filtro = "todos" | "estoque" | "repor" | "pendentes";

/** Itens por página (grade e lista). */
const POR_PAGINA = 20;

type Modal =
  | { tipo: "cadastro"; insumoId?: string }
  | { tipo: "entrada" | "baixa" | "transferir" | "detalhes" | "remover"; insumoId: string }
  | null;

type Visao = "grade" | "lista";
const CHAVE_VISAO = "foodlilly:estoque-insumos-visao";
function lerVisao(): Visao {
  try {
    return localStorage.getItem(CHAVE_VISAO) === "lista" ? "lista" : "grade";
  } catch {
    return "grade";
  }
}
function assinarVisao(avisar: () => void) {
  window.addEventListener(CHAVE_VISAO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(CHAVE_VISAO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

const ORDEM_SITUACAO: Record<Situacao | "pendente", number> = {
  critico: 0,
  atencao: 1,
  adequado: 2,
  pendente: 3,
};
const situacaoOuPendente = (i: ItemEstoque) =>
  i.cadastro ? situacaoDe(i.cadastro) : ("pendente" as const);

export function TelaEstoqueInsumos({
  itens,
  posicoes: posicoesServidor,
  responsaveis,
}: {
  itens: ItemEstoque[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
}) {
  const [busca, setBuscaEstado] = useState("");
  const [ordem, setOrdemEstado] = useState<Ordem>("situacao");
  const [filtro, setFiltroEstado] = useState<Filtro>("todos");
  const [pagina, setPagina] = useState(1);
  const topoLista = useRef<HTMLElement>(null);
  // Mudar a busca, a ordem ou o filtro volta para a primeira página.
  const setBusca = (v: string) => {
    setBuscaEstado(v);
    setPagina(1);
  };
  const setOrdem = (v: Ordem) => {
    setOrdemEstado(v);
    setPagina(1);
  };
  const setFiltro = (v: Filtro) => {
    setFiltroEstado(v);
    setPagina(1);
  };
  const [modal, setModal] = useState<Modal>(null);
  // Posições criadas nos modais aparecem na hora (o refresh traz a lista nova depois).
  const [criadas, setCriadas] = useState<Posicao[]>([]);
  const posicoes = [
    ...posicoesServidor,
    ...criadas.filter((c) => !posicoesServidor.some((p) => p.id === c.id)),
  ].sort(compararNome);
  const onPosicaoCriada = (p: Posicao) => setCriadas((c) => [...c, p]);

  const visao = useSyncExternalStore(assinarVisao, lerVisao, () => "grade" as Visao);
  function escolherVisao(v: Visao) {
    try {
      localStorage.setItem(CHAVE_VISAO, v);
    } catch {}
    window.dispatchEvent(new Event(CHAVE_VISAO));
  }

  // O Next esconde a página ao navegar (Activity) em vez de desmontar: fecha os modais.
  useLayoutEffect(() => () => setModal(null), []);

  const noEstoque = itens.filter(cadastrado);
  const pendentes = itens.filter((i) => !i.cadastro);
  const paraRepor = noEstoque.filter((i) => situacaoDe(i.cadastro) !== "adequado");
  const valorTotal = noEstoque.reduce((s, i) => s + i.cadastro.valor, 0);

  const termo = normalizar(busca);
  const visiveis = itens
    .filter((i) =>
      filtro === "estoque"
        ? i.cadastro
        : filtro === "repor"
          ? i.cadastro && situacaoDe(i.cadastro) !== "adequado"
          : filtro === "pendentes"
            ? !i.cadastro
            : true,
    )
    .filter((i) => !termo || [i.nome, i.categoria].some((t) => normalizar(t).includes(termo)))
    .sort((a, b) => {
      switch (ordem) {
        case "situacao":
          return (
            ORDEM_SITUACAO[situacaoOuPendente(a)] - ORDEM_SITUACAO[situacaoOuPendente(b)] ||
            compararNome(a, b)
          );
        case "nome-asc":
          return compararNome(a, b);
        case "maior-valor":
          return (b.cadastro?.valor ?? -1) - (a.cadastro?.valor ?? -1) || compararNome(a, b);
        case "categoria":
          return a.categoria.localeCompare(b.categoria, "pt-BR") || compararNome(a, b);
      }
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  // A lista pode encolher (ex.: um pendente foi cadastrado): fica na última página que existe.
  const paginaAtual = Math.min(pagina, totalPaginas);
  const daPagina = visiveis.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  function irPara(p: number) {
    setPagina(p);
    topoLista.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const doModal =
    modal && "insumoId" in modal && modal.insumoId
      ? itens.find((i) => i.insumoId === modal.insumoId)
      : undefined;
  const doModalCadastrado = doModal && cadastrado(doModal) ? doModal : undefined;

  function concluir(titulo: string, descricao: string) {
    setModal(null);
    notificar.sucesso(titulo, descricao);
  }
  const acoes = {
    cadastrar: (i: ItemEstoque) => setModal({ tipo: "cadastro", insumoId: i.insumoId }),
    repor: (i: ItemEstoque) => setModal({ tipo: "entrada", insumoId: i.insumoId }),
    baixa: (i: ItemEstoque) => setModal({ tipo: "baixa", insumoId: i.insumoId }),
    transferir: (i: ItemEstoque) => setModal({ tipo: "transferir", insumoId: i.insumoId }),
    detalhes: (i: ItemEstoque) => setModal({ tipo: "detalhes", insumoId: i.insumoId }),
  };

  const filtros: { valor: Filtro; rotulo: string; n: number }[] = [
    { valor: "todos", rotulo: "Todos", n: itens.length },
    { valor: "estoque", rotulo: "No estoque", n: noEstoque.length },
    { valor: "repor", rotulo: "Para repor", n: paraRepor.length },
    { valor: "pendentes", rotulo: "Pendentes", n: pendentes.length },
  ];

  return (
    <>
      <BannerCadastro
        titulo="Estoque de insumos"
        descricao="Saldo, lotes e validade dos ingredientes e embalagens que você cadastrou em Insumos."
        icone={Package}
        resumo={[
          { texto: plural(noEstoque.length, "insumo no estoque", "insumos no estoque"), icone: Package },
          { texto: `${formatarMoeda(valorTotal)} em estoque`, icone: Wallet },
          ...(paraRepor.length
            ? [{ texto: plural(paraRepor.length, "para repor", "para repor"), icone: TriangleAlert }]
            : []),
        ]}
        abas={
          <div role="tablist" aria-label="Filtro" className="flex flex-wrap gap-2">
            {filtros.map((f) => (
              <button
                key={f.valor}
                type="button"
                role="tab"
                aria-selected={filtro === f.valor}
                onClick={() => setFiltro(f.valor)}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-highlight focus-visible:outline-none",
                  filtro === f.valor
                    ? "bg-highlight text-highlight-foreground"
                    : "bg-white/10 text-primary-foreground ring-1 ring-white/15 hover:bg-white/20",
                )}
              >
                {f.rotulo}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    filtro === f.valor ? "bg-black/10" : "bg-white/15",
                  )}
                >
                  {f.n}
                </span>
              </button>
            ))}
          </div>
        }
        busca={busca}
        onBusca={setBusca}
        placeholderBusca="Buscar insumo ou categoria..."
        ordens={ordens}
        ordem={ordem}
        onOrdem={setOrdem}
        onNovo={() => setModal({ tipo: "cadastro" })}
      />

      <section ref={topoLista} className="flex scroll-mt-20 flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {visiveis.length === itens.length
              ? plural(itens.length, "insumo", "insumos")
              : `${visiveis.length} de ${itens.length}`}
          </p>
          <div
            role="radiogroup"
            aria-label="Exibição"
            className="flex h-10 shrink-0 rounded-lg bg-card p-1 ring-1 ring-foreground/10"
          >
            {(
              [
                ["grade", "Grade", LayoutGrid],
                ["lista", "Lista", Rows3],
              ] as const
            ).map(([valor, rotulo, Icone]) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={visao === valor}
                onClick={() => escolherVisao(valor)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  visao === valor
                    ? "bg-highlight text-highlight-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icone className="size-4" />
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        {!itens.length ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
            <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
              <Package className="size-6" />
            </span>
            <p className="font-medium">Nenhum insumo cadastrado ainda.</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              O estoque usa os insumos do Precificar. Cadastre seus ingredientes e embalagens lá
              primeiro.
            </p>
            <Button variant="highlight" size="lg" render={<Link href="/modulo-precificacao/insumos" />}>
              Ir para Insumos
            </Button>
          </div>
        ) : !visiveis.length ? (
          <VazioCadastro
            icone={Package}
            busca={termo ? busca : undefined}
            textoVazio="Nenhum insumo neste filtro."
            dicaVazia="Escolha outro filtro para ver os demais insumos."
            rotuloNovo="Ver todos"
            onLimpar={() => setBusca("")}
            onNovo={() => setFiltro("todos")}
          />
        ) : visao === "grade" ? (
          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {daPagina.map((i) =>
              cadastrado(i) ? (
                <CardEstoque key={i.insumoId} item={i} acoes={acoes} />
              ) : (
                <CardPendente key={i.insumoId} item={i} onConcluir={() => acoes.cadastrar(i)} />
              ),
            )}
          </ul>
        ) : (
          <TabelaEstoque itens={daPagina} acoes={acoes} />
        )}
        {totalPaginas > 1 && (
          <Paginacao
            pagina={paginaAtual}
            total={totalPaginas}
            inicio={(paginaAtual - 1) * POR_PAGINA + 1}
            fim={Math.min(paginaAtual * POR_PAGINA, visiveis.length)}
            itens={visiveis.length}
            onPagina={irPara}
          />
        )}
      </section>

      {modal?.tipo === "cadastro" && (
        <ModalCadastro
          key={modal.insumoId ?? "novo"}
          item={doModal}
          pendentes={pendentes}
          posicoes={posicoes}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "entrada" && doModalCadastrado && (
        <ModalEntrada
          item={doModalCadastrado}
          posicoes={posicoes}
          responsaveis={responsaveis}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "baixa" && doModalCadastrado && (
        <ModalBaixa
          item={doModalCadastrado}
          posicoes={posicoes}
          responsaveis={responsaveis}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "transferir" && doModalCadastrado && (
        <ModalTransferir
          item={doModalCadastrado}
          posicoes={posicoes}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "detalhes" && doModalCadastrado && (
        <ModalDetalhes
          item={doModalCadastrado}
          posicoes={posicoes}
          onConfigurar={() => setModal({ tipo: "cadastro", insumoId: doModalCadastrado.insumoId })}
          onRemover={() => setModal({ tipo: "remover", insumoId: doModalCadastrado.insumoId })}
          onFechar={() => setModal(null)}
        />
      )}
      {modal?.tipo === "remover" && doModalCadastrado && (
        <ModalExcluir
          item="insumo do estoque"
          nome={doModalCadastrado.nome}
          consequencia="O saldo, os lotes e o histórico de movimentações serão apagados. O insumo continua cadastrado em Insumos."
          detalhes={[
            {
              rotulo: "Saldo",
              valor: `${formatarQtd(doModalCadastrado.cadastro.quantidade)} ${unidadeCurta(doModalCadastrado.unidade)}`,
            },
            { rotulo: "Valor em estoque", valor: formatarMoeda(doModalCadastrado.cadastro.valor) },
          ]}
          excluir={() => removerDoEstoque(doModalCadastrado.cadastro.itemId)}
          onFechar={() => setModal(null)}
          onConcluido={() => concluir("Removido do estoque", doModalCadastrado.nome)}
        />
      )}
    </>
  );
}

type Acoes = Record<
  "cadastrar" | "repor" | "baixa" | "transferir" | "detalhes",
  (i: ItemEstoque) => void
>;

/** Aviso de validade do lote que vence primeiro (vencido ou em até 7 dias). */
function avisoValidade(c: CadastroEstoque) {
  const v = proximaValidade(c.lotes);
  if (!v) return null;
  const dias = diasAte(v);
  if (dias < 0) return { texto: "Lote vencido", classe: "text-destructive" };
  if (dias === 0) return { texto: "Lote vence hoje", classe: "text-destructive" };
  if (dias <= 7)
    return { texto: `Lote vence em ${plural(dias, "dia", "dias")}`, classe: "text-amber-700" };
  return null;
}

function Nivel({ c, unidade }: { c: CadastroEstoque; unidade: string }) {
  const s = SITUACOES[situacaoDe(c)];
  const nivel = nivelDe(c);
  if (nivel == null)
    return <p className="text-[11px] text-muted-foreground">Mínimo não definido</p>;
  return (
    <div className="flex flex-col gap-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", s.barra)}
          style={{ width: `${Math.min(100, Math.max(0, nivel * 100))}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span title={`Estoque mínimo (${unidade})`}>
          Mín: {c.minimo != null ? formatarQtd(c.minimo) : "—"}
        </span>
        <span className={cn("font-semibold", s.texto)}>{formatarPercentual(nivel, 0)}</span>
        <span title={`Ponto de pedido (${unidade})`}>
          Ped: {c.pontoPedido != null ? formatarQtd(c.pontoPedido) : "—"}
        </span>
      </div>
    </div>
  );
}

function BotoesMov({ item, acoes, compacto }: { item: Cadastrado; acoes: Acoes; compacto?: boolean }) {
  const base = compacto
    ? "h-8 gap-1 px-2.5 text-xs"
    : "h-auto flex-col gap-0.5 px-1 py-1.5 text-[11px]";
  return (
    <>
      <Button
        variant="outline"
        onClick={() => acoes.repor(item)}
        className={cn(base, "border-success/30 bg-success/5 text-success hover:bg-success/10 hover:text-success")}
        aria-label={`Repor ${item.nome}`}
      >
        <Plus className="size-4" />
        Repor
      </Button>
      <Button
        variant="outline"
        onClick={() => acoes.baixa(item)}
        className={cn(base, "border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 hover:text-destructive")}
        aria-label={`Dar baixa em ${item.nome}`}
      >
        <Minus className="size-4" />
        Baixa
      </Button>
      <Button
        variant="outline"
        onClick={() => acoes.transferir(item)}
        className={cn(base, "text-muted-foreground")}
        aria-label={`Transferir ${item.nome}`}
        title="Transferir entre posições"
      >
        <ArrowLeftRight className="size-4" />
        {!compacto && "Transferir"}
      </Button>
    </>
  );
}

function CardEstoque({ item, acoes }: { item: Cadastrado; acoes: Acoes }) {
  const c = item.cadastro;
  const s = SITUACOES[situacaoDe(c)];
  const validade = avisoValidade(c);
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10 transition-shadow hover:shadow-md">
      <span
        className={cn(
          "mx-auto rounded-b-lg px-2.5 py-0.5 text-[9px] font-bold tracking-wider uppercase",
          s.selo,
        )}
      >
        {s.rotulo}
      </span>
      <div className="flex flex-1 flex-col gap-2.5 px-3 pt-1.5 pb-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold uppercase" title={item.nome}>
            {item.nome}
          </h3>
          <p className="truncate text-[11px] text-muted-foreground">{item.categoria}</p>
        </div>
        <div className="text-center">
          <p className="text-3xl font-bold tracking-tight tabular-nums">{formatarQtd(c.quantidade)}</p>
          <p className="text-xs text-muted-foreground">{nomeUnidade(item.unidade, c.quantidade)}</p>
          {validade && (
            <p className={cn("mt-1 flex items-center justify-center gap-1 text-xs font-semibold", validade.classe)}>
              <CalendarClock className="size-3.5" />
              {validade.texto}
            </p>
          )}
        </div>
        <div className="mt-auto">
          <Nivel c={c} unidade={unidadeCurta(item.unidade)} />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            Valor
          </p>
          <p className="text-sm font-bold tabular-nums">{formatarMoeda(c.valor)}</p>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <BotoesMov item={item} acoes={acoes} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => acoes.detalhes(item)}
        className="border-t py-2 text-xs font-semibold transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
      >
        Ver detalhes
      </button>
    </li>
  );
}

function CardPendente({ item, onConcluir }: { item: ItemEstoque; onConcluir: () => void }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border-2 border-dashed border-highlight/50 bg-card">
      <span className="mx-auto rounded-b-lg bg-highlight-soft px-2.5 py-0.5 text-[9px] font-bold tracking-wider text-highlight-foreground uppercase">
        Cadastro pendente
      </span>
      <div className="flex flex-1 flex-col gap-2.5 px-3 pt-1.5 pb-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold uppercase" title={item.nome}>
            {item.nome}
          </h3>
          <p className="truncate text-[11px] text-muted-foreground">Insumos · {item.categoria}</p>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-1 py-1 text-center text-muted-foreground">
          <Package className="size-7 opacity-60" />
          <p className="text-xs">Sem estoque cadastrado</p>
          <p className="text-[11px]">
            Custo de referência: {formatarCustoUnitario(item.custoReferencia)}/
            {unidadeCurta(item.unidade)}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={onConcluir}
          className="h-9 border-dashed border-highlight bg-highlight-soft/50 text-xs font-semibold text-highlight-foreground hover:bg-highlight-soft"
        >
          <Plus data-icon="inline-start" />
          Concluir cadastro
        </Button>
      </div>
      <Link
        href="/modulo-precificacao/insumos"
        className="flex items-center justify-center gap-1 border-t py-2 text-xs font-semibold transition-colors hover:bg-muted"
      >
        Ver em Insumos
        <ArrowUpRight className="size-3" />
      </Link>
    </li>
  );
}

function TabelaEstoque({ itens, acoes }: { itens: ItemEstoque[]; acoes: Acoes }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-card ring-1 ring-foreground/10">
      <table className="w-full min-w-[880px] text-sm">
        <thead className="text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <tr className="border-b">
            <th className="px-4 py-3">Insumo</th>
            <th className="px-3 py-3 text-center">Quantidade</th>
            <th className="px-3 py-3 text-right">Valor</th>
            <th className="w-44 px-3 py-3">Nível</th>
            <th className="px-3 py-3 text-center">Situação</th>
            <th className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((i) => {
            const c = i.cadastro;
            const s = c ? SITUACOES[situacaoDe(c)] : null;
            const validade = c ? avisoValidade(c) : null;
            return (
              <tr key={i.insumoId} className="border-b last:border-0">
                <td
                  className={cn(
                    "border-l-4 px-4 py-3",
                    s ? s.borda : "border-l-highlight/50",
                  )}
                >
                  <p className="font-medium">{i.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {c ? i.categoria : `Insumos · ${i.categoria}`}
                    {validade && (
                      <span className={cn("ml-2 font-semibold", validade.classe)}>
                        {validade.texto}
                      </span>
                    )}
                  </p>
                </td>
                <td className="px-3 py-3 text-center">
                  {c ? (
                    <>
                      <p className="font-bold tabular-nums">{formatarQtd(c.quantidade)}</p>
                      <p className="text-xs text-muted-foreground">
                        {nomeUnidade(i.unidade, c.quantidade)}
                      </p>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">Sem estoque</span>
                  )}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {c ? (
                    <span className="font-semibold">{formatarMoeda(c.valor)}</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {formatarCustoUnitario(i.custoReferencia)}/{unidadeCurta(i.unidade)}
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {c ? (
                    <Nivel c={c} unidade={unidadeCurta(i.unidade)} />
                  ) : (
                    <span className="text-xs text-muted-foreground italic">Não cadastrado</span>
                  )}
                </td>
                <td className="px-3 py-3 text-center">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                      s ? s.selo : "bg-highlight-soft text-highlight-foreground",
                    )}
                  >
                    {s ? s.rotulo : "Pendente"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1.5">
                    {c ? (
                      <>
                        <BotoesMov item={i as Cadastrado} acoes={acoes} compacto />
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="size-8"
                          onClick={() => acoes.detalhes(i)}
                          aria-label={`Ver detalhes de ${i.nome}`}
                          title="Ver detalhes"
                        >
                          <Eye />
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => acoes.cadastrar(i)}
                        className="h-8 border-dashed border-highlight px-3 text-xs font-semibold text-highlight-foreground hover:bg-highlight-soft"
                      >
                        <Plus data-icon="inline-start" />
                        Concluir cadastro
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Páginas: anterior, números (com "…" quando são muitas) e próxima. */
function Paginacao({
  pagina,
  total,
  inicio,
  fim,
  itens,
  onPagina,
}: {
  pagina: number;
  total: number;
  inicio: number;
  fim: number;
  itens: number;
  onPagina: (p: number) => void;
}) {
  // Primeira, última e as vizinhas da atual; o resto vira "…".
  const numeros = Array.from({ length: total }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === total || Math.abs(n - pagina) <= 1,
  );
  const comReticencias = numeros.flatMap((n, i) =>
    i > 0 && n - numeros[i - 1] > 1 ? (["…", n] as const) : ([n] as const),
  );
  const botao =
    "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav
      aria-label="Páginas"
      className="flex flex-col items-center justify-between gap-3 sm:flex-row"
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        Mostrando {inicio}–{fim} de {itens}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPagina(pagina - 1)}
          disabled={pagina === 1}
          className={cn(botao, "gap-1 bg-card ring-1 ring-foreground/10 hover:bg-muted")}
          aria-label="Página anterior"
        >
          <ChevronLeft className="size-4" />
          <span className="hidden sm:inline">Anterior</span>
        </button>
        {comReticencias.map((n, i) =>
          n === "…" ? (
            <span key={`r${i}`} className="px-1 text-muted-foreground" aria-hidden>
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onPagina(n)}
              aria-current={n === pagina ? "page" : undefined}
              aria-label={`Página ${n}`}
              className={cn(
                botao,
                n === pagina
                  ? "bg-primary text-primary-foreground"
                  : "bg-card ring-1 ring-foreground/10 hover:bg-muted",
              )}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPagina(pagina + 1)}
          disabled={pagina === total}
          className={cn(botao, "gap-1 bg-card ring-1 ring-foreground/10 hover:bg-muted")}
          aria-label="Próxima página"
        >
          <span className="hidden sm:inline">Próxima</span>
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
