"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  CalendarClock,
  ChefHat,
  ShoppingBag,
  Eye,
  LayoutGrid,
  Minus,
  Plus,
  Rows3,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { cn } from "cn";

import { BannerCadastro, ModalExcluir, VazioCadastro } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/numero-br";
import { compararNome, normalizar, plural } from "@/lib/texto";

import { removerDoEstoque, type ResumoProducao } from "./actions";
import { ModalBaixa, ModalDetalhes, ModalTransferir } from "./modais";
import { avisoValidade, Nivel, Paginacao } from "./pecas";
import {
  CONSUMOS,
  CONSUMOS_PRODUTO,
  type AlvoFicha,
  formatarCustoUnitario,
  formatarQtd,
  situacaoFicha,
  SITUACOES,
  type CadastroEstoque,
  type Posicao,
  type FichaEstoque,
  type Responsavel,
  type Situacao,
} from "./tipos";
import { ModalConfigurarFicha, ModalProduzido, ModalProducao } from "./modais-ficha";

/** Cards por página (o mesmo das fichas no Precificar). */
const POR_PAGINA = 15;

type ComEstoque = FichaEstoque & { cadastro: CadastroEstoque };
const comCadastro = (p: FichaEstoque): p is ComEstoque => p.cadastro !== null;
const situacao = (p: FichaEstoque) => situacaoFicha(p.cadastro);
const paraProduzir = (s: Situacao) => s === "critico" || s === "atencao";
const TIPO = { massa: "Massa", recheio: "Recheio", produto: "Produto" } as const;

/** Textos e ícones de cada estoque de fichas. */
const CONFIG = {
  preparacao: {
    titulo: "Estoque de preparações",
    descricao:
      "Massas, recheios e bases já produzidos. Ao registrar uma produção, os insumos e as receitas usados saem do estoque.",
    icone: ChefHat,
    singular: "preparação",
    plural: "preparações",
    emEstoque: ["preparação em estoque", "preparações em estoque"] as [string, string],
    todas: "Todas",
    vazio: "Nenhuma massa ou recheio cadastrado ainda.",
    dicaVazio:
      "O estoque de preparações usa as receitas do Precificar. Cadastre suas massas e recheios lá primeiro.",
    link: { href: "/modulo-precificacao/receitas", rotulo: "Ir para Receitas" },
    busca: "Buscar receita ou categoria...",
    nenhumFiltro: "Nenhuma preparação neste filtro.",
    verTodas: "Ver todas",
    removido: "Removida do estoque",
    verFicha: "Ver receita",
    consumos: CONSUMOS,
    comPedido: false,
    chaveVisao: "foodlilly:estoque-preparacoes-visao",
  },
  produto: {
    titulo: "Estoque de produtos",
    descricao:
      "Produtos prontos para vender. Ao registrar uma produção, os insumos, as receitas e os produtos usados saem do estoque.",
    icone: ShoppingBag,
    singular: "produto",
    plural: "produtos",
    emEstoque: ["produto em estoque", "produtos em estoque"] as [string, string],
    todas: "Todos",
    vazio: "Nenhum produto cadastrado ainda.",
    dicaVazio:
      "O estoque de produtos usa as fichas de produto do Precificar. Cadastre seus produtos lá primeiro.",
    link: { href: "/modulo-precificacao/receitas/produtos", rotulo: "Ir para Produtos" },
    busca: "Buscar produto ou categoria...",
    nenhumFiltro: "Nenhum produto neste filtro.",
    verTodas: "Ver todos",
    removido: "Removido do estoque",
    verFicha: "Ver ficha",
    consumos: CONSUMOS_PRODUTO,
    comPedido: true,
    chaveVisao: "foodlilly:estoque-produtos-visao",
  },
} satisfies Record<AlvoFicha, unknown>;

const ordens = {
  situacao: "Situação (produzir primeiro)",
  "nome-asc": "Nome (A–Z)",
  "maior-valor": "Maior valor em estoque",
  categoria: "Categoria",
};
type Ordem = keyof typeof ordens;
type Filtro = "todos" | "estoque" | "produzir" | "sem";

const ORDEM_SITUACAO: Record<Situacao, number> = {
  critico: 0,
  atencao: 1,
  sem_estoque: 2,
  sem_minimo: 3,
  adequado: 4,
};

type Modal =
  | {
      tipo: "producao" | "consumir" | "transferir" | "detalhes" | "configurar" | "remover";
      fichaId: string;
      /** Transferência que já começa em "Sem posição". */
      organizar?: boolean;
    }
  | { tipo: "produzido"; fichaId: string; resumo: ResumoProducao }
  | null;

type Visao = "grade" | "lista";
const EVENTO_VISAO = "foodlilly:estoque-fichas-visao";
function lerVisao(chave: string): Visao {
  try {
    return localStorage.getItem(chave) === "lista" ? "lista" : "grade";
  } catch {
    return "grade";
  }
}
function assinarVisao(avisar: () => void) {
  window.addEventListener(EVENTO_VISAO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO_VISAO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

/** Estoque de preparações (massas e recheios) ou de produtos: mesma tela, textos de `CONFIG`. */
export function TelaEstoqueFichas({
  alvo,
  fichas: preparacoes,
  categorias,
  posicoes: posicoesServidor,
  responsaveis,
}: {
  alvo: AlvoFicha;
  fichas: FichaEstoque[];
  categorias: string[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
}) {
  const cfg = CONFIG[alvo];
  const [busca, setBuscaEstado] = useState("");
  const [ordem, setOrdemEstado] = useState<Ordem>("situacao");
  const [filtro, setFiltroEstado] = useState<Filtro>("todos");
  const [categoria, setCategoriaEstado] = useState("");
  const [pagina, setPagina] = useState(1);
  const topoLista = useRef<HTMLElement>(null);
  // Mudar a busca, a ordem ou os filtros volta para a primeira página.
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
  const setCategoria = (v: string) => {
    setCategoriaEstado(v);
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

  const visao = useSyncExternalStore(assinarVisao, () => lerVisao(cfg.chaveVisao), () => "grade" as Visao);
  function escolherVisao(v: Visao) {
    try {
      localStorage.setItem(cfg.chaveVisao, v);
    } catch {}
    window.dispatchEvent(new Event(EVENTO_VISAO));
  }

  // O Next esconde a página ao navegar (Activity) em vez de desmontar: fecha os modais.
  useLayoutEffect(() => () => setModal(null), []);

  const emEstoque = preparacoes.filter((p) => (p.cadastro?.quantidade ?? 0) > 0);
  const aProduzir = preparacoes.filter((p) => paraProduzir(situacao(p)));
  const semEstoque = preparacoes.filter((p) => situacao(p) === "sem_estoque");
  const valorTotal = preparacoes.reduce((s, p) => s + (p.cadastro?.valor ?? 0), 0);

  const termo = normalizar(busca);
  const visiveis = preparacoes
    .filter((p) =>
      filtro === "estoque"
        ? (p.cadastro?.quantidade ?? 0) > 0
        : filtro === "produzir"
          ? paraProduzir(situacao(p))
          : filtro === "sem"
            ? situacao(p) === "sem_estoque"
            : true,
    )
    .filter((p) => !categoria || p.categoria === categoria)
    .filter((p) => !termo || [p.nome, p.categoria].some((t) => normalizar(t).includes(termo)))
    .sort((a, b) => {
      switch (ordem) {
        case "situacao":
          return ORDEM_SITUACAO[situacao(a)] - ORDEM_SITUACAO[situacao(b)] || compararNome(a, b);
        case "nome-asc":
          return compararNome(a, b);
        case "maior-valor":
          return (b.cadastro?.valor ?? 0) - (a.cadastro?.valor ?? 0) || compararNome(a, b);
        case "categoria":
          return a.categoria.localeCompare(b.categoria, "pt-BR") || compararNome(a, b);
      }
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const daPagina = visiveis.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  function irPara(p: number) {
    setPagina(p);
    topoLista.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const doModal = modal ? preparacoes.find((p) => p.fichaId === modal.fichaId) : undefined;
  const doModalComEstoque = doModal && comCadastro(doModal) ? doModal : undefined;
  const itemModal = doModalComEstoque && {
    nome: doModalComEstoque.nome,
    categoria: `${TIPO[doModalComEstoque.tipo]} · ${doModalComEstoque.categoria}`,
    unidade: doModalComEstoque.unidade,
    cadastro: doModalComEstoque.cadastro,
  };

  function concluir(titulo: string, descricao: string) {
    setModal(null);
    notificar.sucesso(titulo, descricao);
  }
  const acoes: Acoes = {
    produzir: (p) => setModal({ tipo: "producao", fichaId: p.fichaId }),
    consumir: (p) => setModal({ tipo: "consumir", fichaId: p.fichaId }),
    transferir: (p) => setModal({ tipo: "transferir", fichaId: p.fichaId }),
    detalhes: (p) => setModal({ tipo: "detalhes", fichaId: p.fichaId }),
  };

  const filtros: { valor: Filtro; rotulo: string; n: number }[] = [
    { valor: "todos", rotulo: cfg.todas, n: preparacoes.length },
    { valor: "estoque", rotulo: "Em estoque", n: emEstoque.length },
    { valor: "produzir", rotulo: "Para produzir", n: aProduzir.length },
    { valor: "sem", rotulo: "Sem estoque", n: semEstoque.length },
  ];

  return (
    <>
      <BannerCadastro
        titulo={cfg.titulo}
        descricao={cfg.descricao}
        icone={cfg.icone}
        resumo={[
          { texto: plural(emEstoque.length, cfg.emEstoque[0], cfg.emEstoque[1]), icone: cfg.icone },
          { texto: `${formatarMoeda(valorTotal)} em estoque`, icone: Wallet },
          ...(aProduzir.length
            ? [{ texto: plural(aProduzir.length, "para produzir", "para produzir"), icone: TriangleAlert }]
            : []),
        ]}
        abas={
          <div role="tablist" aria-label="Situação" className="flex flex-wrap gap-2">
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
        filtros={
          categorias.length > 1 && (
            <label className="w-full sm:w-48">
              <span className="sr-only">Categoria</span>
              <SelectNativo
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="h-11 border-white/15 bg-white/10 text-primary-foreground [&>option]:text-foreground"
              >
                <option value="">Todas as categorias</option>
                {categorias.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectNativo>
            </label>
          )
        }
        busca={busca}
        onBusca={setBusca}
        placeholderBusca={cfg.busca}
        ordens={ordens}
        ordem={ordem}
        onOrdem={setOrdem}
      />

      <section ref={topoLista} className="flex scroll-mt-20 flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {visiveis.length === preparacoes.length
              ? plural(preparacoes.length, cfg.singular, cfg.plural)
              : `${visiveis.length} de ${preparacoes.length}`}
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

        {!preparacoes.length ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
            <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
              <cfg.icone className="size-6" />
            </span>
            <p className="font-medium">{cfg.vazio}</p>
            <p className="max-w-sm text-sm text-muted-foreground">{cfg.dicaVazio}</p>
            <Button variant="highlight" size="lg" render={<Link href={cfg.link.href} />}>
              {cfg.link.rotulo}
            </Button>
          </div>
        ) : !visiveis.length ? (
          <VazioCadastro
            icone={cfg.icone}
            busca={termo ? busca : undefined}
            textoVazio={cfg.nenhumFiltro}
            dicaVazia="Escolha outro filtro ou categoria."
            rotuloNovo={cfg.verTodas}
            onLimpar={() => setBusca("")}
            onNovo={() => {
              setFiltro("todos");
              setCategoria("");
            }}
          />
        ) : visao === "grade" ? (
          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {daPagina.map((p) => (
              <CardFicha key={p.fichaId} p={p} acoes={acoes} verFicha={cfg.verFicha} />
            ))}
          </ul>
        ) : (
          <TabelaFichas itens={daPagina} acoes={acoes} rotuloColuna={alvo === "produto" ? "Produto" : "Preparação"} />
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

      {modal?.tipo === "producao" && doModal && (
        <ModalProducao
          preparacao={doModal}
          posicoes={posicoes}
          responsaveis={responsaveis}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(null)}
          onProduzido={(resumo) => setModal({ tipo: "produzido", fichaId: doModal.fichaId, resumo })}
        />
      )}
      {modal?.tipo === "produzido" && doModal && (
        <ModalProduzido preparacao={doModal} resumo={modal.resumo} onFechar={() => setModal(null)} />
      )}
      {modal?.tipo === "configurar" && doModal && (
        <ModalConfigurarFicha
          preparacao={doModal}
          posicoes={posicoes}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "consumir" && itemModal && (
        <ModalBaixa
          item={itemModal}
          posicoes={posicoes}
          responsaveis={responsaveis}
          titulo="Consumir do estoque"
          tipos={cfg.consumos}
          comPedido={cfg.comPedido}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "transferir" && itemModal && (
        <ModalTransferir
          item={itemModal}
          origemInicial={modal.organizar ? null : undefined}
          posicoes={posicoes}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "detalhes" && itemModal && doModalComEstoque && (
        <ModalDetalhes
          item={itemModal}
          posicoes={posicoes}
          situacao={situacao(doModalComEstoque)}
          semLotes="Sem saldo. Use Produzir para registrar uma produção."
          onOrganizar={() => setModal({ tipo: "transferir", fichaId: doModalComEstoque.fichaId, organizar: true })}
          onConfigurar={() => setModal({ tipo: "configurar", fichaId: doModalComEstoque.fichaId })}
          onRemover={() => setModal({ tipo: "remover", fichaId: doModalComEstoque.fichaId })}
          onFechar={() => setModal(null)}
        />
      )}
      {modal?.tipo === "remover" && doModalComEstoque && (
        <ModalExcluir
          item={`${cfg.singular} do estoque`}
          nome={doModalComEstoque.nome}
          consequencia="O saldo, os lotes, o histórico e a configuração do mínimo serão apagados. A ficha continua no Precificar (o que já foi baixado não volta)."
          detalhes={[
            { rotulo: "Saldo", valor: `${formatarQtd(doModalComEstoque.cadastro.quantidade)} un.` },
            { rotulo: "Valor em estoque", valor: formatarMoeda(doModalComEstoque.cadastro.valor) },
          ]}
          excluir={() => removerDoEstoque(doModalComEstoque.cadastro.itemId)}
          onFechar={() => setModal(null)}
          onConcluido={() => concluir(cfg.removido, doModalComEstoque.nome)}
        />
      )}
    </>
  );
}

type Acoes = Record<"produzir" | "consumir" | "transferir" | "detalhes", (p: FichaEstoque) => void>;

function BotoesMov({ p, acoes, compacto }: { p: FichaEstoque; acoes: Acoes; compacto?: boolean }) {
  const base = compacto
    ? "h-8 gap-1 px-2.5 text-xs"
    : "h-auto flex-col gap-0.5 px-1 py-1.5 text-[11px]";
  return (
    <>
      <Button
        variant="outline"
        onClick={() => acoes.produzir(p)}
        className={cn(base, "border-success/30 bg-success/5 text-success hover:bg-success/10 hover:text-success")}
        aria-label={`Produzir ${p.nome}`}
      >
        <Plus className="size-4" />
        Produzir
      </Button>
      <Button
        variant="outline"
        onClick={() => acoes.consumir(p)}
        className={cn(base, "border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 hover:text-destructive")}
        aria-label={`Consumir ${p.nome}`}
      >
        <Minus className="size-4" />
        Consumir
      </Button>
      <Button
        variant="outline"
        onClick={() => acoes.transferir(p)}
        className={cn(base, "text-muted-foreground")}
        aria-label={`Transferir ${p.nome}`}
        title="Transferir entre posições"
      >
        <ArrowLeftRight className="size-4" />
        {!compacto && "Transferir"}
      </Button>
    </>
  );
}

function BotaoIniciar({ p, acoes, compacto }: { p: FichaEstoque; acoes: Acoes; compacto?: boolean }) {
  return (
    <Button
      onClick={() => acoes.produzir(p)}
      className={cn(
        "bg-success text-white hover:bg-success/90",
        compacto ? "h-8 px-3 text-xs" : "h-9 w-full text-xs font-semibold",
      )}
    >
      <ChefHat data-icon="inline-start" />
      Iniciar produção
    </Button>
  );
}

function CardFicha({ p, acoes, verFicha }: { p: FichaEstoque; acoes: Acoes; verFicha: string }) {
  const c = p.cadastro;
  const sit = situacao(p);
  const s = SITUACOES[sit];
  const zerado = sit === "sem_estoque";
  const validade = c && !zerado ? avisoValidade(c) : null;
  const qtd = c?.quantidade ?? 0;
  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10 transition-shadow hover:shadow-md",
      )}
    >
      <span
        className={cn("mx-auto rounded-b-lg px-2.5 py-0.5 text-[9px] font-bold tracking-wider uppercase", s.selo)}
      >
        {s.rotulo}
      </span>
      <div className="flex flex-1 flex-col gap-2.5 px-3 pt-1.5 pb-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold uppercase" title={p.nome}>
            {p.nome}
          </h3>
          <p className="truncate text-[11px] text-muted-foreground">
            {TIPO[p.tipo]} · {p.categoria}
          </p>
        </div>
        <div className={cn("text-center", zerado && "text-muted-foreground")}>
          <p className="text-3xl font-bold tracking-tight tabular-nums">{formatarQtd(qtd)}</p>
          <p className="text-xs text-muted-foreground">{qtd === 1 ? "unidade" : "unidades"}</p>
          {validade && (
            <p className={cn("mt-1 flex items-center justify-center gap-1 text-xs font-semibold", validade.classe)}>
              <CalendarClock className="size-3.5" />
              {validade.texto}
            </p>
          )}
        </div>
        <div className="mt-auto">
          {c && !zerado ? (
            <Nivel c={c} unidade="un." />
          ) : (
            <p className="text-[11px] text-muted-foreground">
              {c?.minimo != null ? `Mín: ${formatarQtd(c.minimo)} un.` : "Mínimo não definido"}
            </p>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            {zerado ? "Custo/un." : "Valor"}
          </p>
          <p className="text-sm font-bold tabular-nums">
            {zerado ? formatarCustoUnitario(p.custoUnitario) : formatarMoeda(c!.valor)}
          </p>
        </div>
        {zerado ? (
          <BotaoIniciar p={p} acoes={acoes} />
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            <BotoesMov p={p} acoes={acoes} />
          </div>
        )}
      </div>
      {c ? (
        <button
          type="button"
          onClick={() => acoes.detalhes(p)}
          className="border-t py-2 text-xs font-semibold transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
        >
          Ver detalhes
        </button>
      ) : (
        <Link
          href={`/modulo-precificacao/receitas/ficha/${p.fichaId}`}
          className="border-t py-2 text-center text-xs font-semibold transition-colors hover:bg-muted"
        >
          {verFicha}
        </Link>
      )}
    </li>
  );
}

function TabelaFichas({
  itens,
  acoes,
  rotuloColuna,
}: {
  itens: FichaEstoque[];
  acoes: Acoes;
  rotuloColuna: string;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-card ring-1 ring-foreground/10">
      <table className="w-full min-w-[880px] text-sm">
        <thead className="text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <tr className="border-b">
            <th className="px-4 py-3">{rotuloColuna}</th>
            <th className="px-3 py-3 text-center">Quantidade</th>
            <th className="px-3 py-3 text-right">Valor</th>
            <th className="w-44 px-3 py-3">Nível</th>
            <th className="px-3 py-3 text-center">Situação</th>
            <th className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((p) => {
            const c = p.cadastro;
            const sit = situacao(p);
            const s = SITUACOES[sit];
            const zerado = sit === "sem_estoque";
            const validade = c && !zerado ? avisoValidade(c) : null;
            return (
              <tr key={p.fichaId} className="border-b last:border-0">
                <td className={cn("border-l-4 px-4 py-3", s.borda)}>
                  <p className="font-medium">{p.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {TIPO[p.tipo]} · {p.categoria}
                    {validade && (
                      <span className={cn("ml-2 font-semibold", validade.classe)}>{validade.texto}</span>
                    )}
                  </p>
                </td>
                <td className="px-3 py-3 text-center">
                  <p className="font-bold tabular-nums">{formatarQtd(c?.quantidade ?? 0)}</p>
                  <p className="text-xs text-muted-foreground">un.</p>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {zerado ? (
                    <span className="text-xs text-muted-foreground">
                      {formatarCustoUnitario(p.custoUnitario)}/un.
                    </span>
                  ) : (
                    <span className="font-semibold">{formatarMoeda(c!.valor)}</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {c && !zerado ? (
                    <Nivel c={c} unidade="un." />
                  ) : (
                    <span className="text-xs text-muted-foreground italic">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-center">
                  <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", s.selo)}>
                    {s.rotulo}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1.5">
                    {zerado ? <BotaoIniciar p={p} acoes={acoes} compacto /> : <BotoesMov p={p} acoes={acoes} compacto />}
                    {c && (
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="size-8"
                        onClick={() => acoes.detalhes(p)}
                        aria-label={`Ver detalhes de ${p.nome}`}
                        title="Ver detalhes"
                      >
                        <Eye />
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
