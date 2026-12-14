"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarClock,
  Check,
  ChefHat,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  History,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { cn } from "cn";

import { ModalExcluir } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { CampoData } from "@/components/campo-data";
import { Indicador } from "@/components/indicador";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { imprimirElemento } from "@/lib/imprimir";
import { formatarMoeda } from "@/lib/numero-br";
import { normalizar, plural } from "@/lib/texto";

import {
  cancelarEncomenda,
  excluirEncomenda,
  linhaDoTempo,
  marcarEntregue,
  mudarProducao,
  receberRestante,
  type Evento,
} from "../_comum/actions";
import { ModalEncomenda } from "../_comum/modal-encomenda";
import { ModalOrdemProducao } from "../_comum/ordem-producao";
import { FORMAS } from "../../modulo-financeiro/gastos-recebimentos/tipos";
import type { ContextoEntrega } from "../_comum/entregas";
import {
  dataBr,
  dataCurta,
  diaDaSemana,
  ETAPAS_PRODUCAO,
  FINANCEIRO,
  financeiro,
  fimDoMes,
  linkWhatsapp,
  pendenteDeEntrega,
  PRODUCAO,
  resumoItens,
  SITUACAO_ENTREGA,
  situacaoEntrega,
  somarDias,
  TIPOS_ENTREGA,
  type Cliente,
  type Encomenda,
  type Financeiro,
  type FormaPagamento,
  type Producao,
  type ProdutoCatalogo,
} from "../_comum/tipos";

type Periodo = "hoje" | "semana" | "mes" | "personalizado";
const PERIODOS: Record<Periodo, string> = {
  hoje: "Hoje",
  semana: "Próximos 7 dias",
  mes: "Este mês",
  personalizado: "Personalizado",
};
type Situacao = "ativas" | "a_entregar" | "entregues" | "canceladas" | "todas";
const SITUACOES: Record<Situacao, string> = {
  ativas: "Todas, menos canceladas",
  a_entregar: "A entregar",
  entregues: "Entregues",
  canceladas: "Canceladas",
  todas: "Todas",
};

type Modal =
  | { tipo: "nova" }
  | { tipo: "editar"; e: Encomenda }
  | { tipo: "excluir"; e: Encomenda }
  | { tipo: "tempo"; e: Encomenda }
  | { tipo: "ordem"; e: Encomenda }
  | { tipo: "receber"; e: Encomenda }
  | null;

const qtd = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function TelaPedidos({
  encomendas,
  clientes,
  catalogo,
  entrega,
  hoje,
}: {
  encomendas: Encomenda[];
  clientes: Cliente[];
  catalogo: ProdutoCatalogo[];
  entrega: ContextoEntrega;
  hoje: string;
}) {
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [inicioP, setInicioP] = useState(hoje);
  const [fimP, setFimP] = useState(somarDias(hoje, 30));
  const [busca, setBusca] = useState("");
  const [filtros, setFiltros] = useState(false);
  const [situacao, setSituacao] = useState<Situacao>("ativas");
  const [fProducao, setFProducao] = useState<Producao | "">("");
  const [fPagamento, setFPagamento] = useState<Financeiro | "">("");
  const [fTipo, setFTipo] = useState<"" | "retirada" | "entrega" | "nenhum">("");
  const [aba, setAba] = useState<"pedidos" | "producao">("pedidos");
  const [modal, setModal] = useState<Modal>(null);
  const impressao = useRef<HTMLDivElement>(null);

  // A página fica escondida ao navegar (não desmonta): fecha os modais.
  useLayoutEffect(() => () => setModal(null), []);

  const [inicio, fim] =
    periodo === "hoje"
      ? [hoje, hoje]
      : periodo === "semana"
        ? [hoje, somarDias(hoje, 6)]
        : periodo === "mes"
          ? [`${hoje.slice(0, 7)}-01`, fimDoMes(hoje)]
          : [inicioP <= fimP ? inicioP : fimP, inicioP <= fimP ? fimP : inicioP];

  const atrasadas = encomendas.filter((e) => pendenteDeEntrega(e) && e.dataEntrega < hoje);
  const termo = normalizar(busca.trim());
  const filtradas = encomendas.filter((e) => {
    if (e.dataEntrega < inicio || e.dataEntrega > fim) return false;
    if (situacao === "ativas" && e.canceladaEm) return false;
    if (situacao === "a_entregar" && !pendenteDeEntrega(e)) return false;
    if (situacao === "entregues" && !e.entregueEm) return false;
    if (situacao === "canceladas" && !e.canceladaEm) return false;
    if (fProducao && e.producao !== fProducao) return false;
    if (fPagamento && financeiro(e) !== fPagamento) return false;
    if (fTipo && (fTipo === "nenhum" ? e.tipoEntrega : e.tipoEntrega !== fTipo)) return false;
    if (termo) {
      const alvo = normalizar(`#${e.numero} ${e.clienteNome ?? ""} ${e.itens.map((i) => i.nome).join(" ")} ${e.obsCliente ?? ""}`);
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });
  const validas = filtradas.filter((e) => !e.canceladaEm);
  const valor = validas.reduce((s, e) => s + e.total, 0);
  const recebido = validas.reduce((s, e) => s + e.valorRecebido, 0);
  const aEntregar = validas.filter(pendenteDeEntrega).length;
  const filtrosAtivos = [situacao !== "ativas", fProducao, fPagamento, fTipo].filter(Boolean).length;

  const grupos = (() => {
    const m = new Map<string, Encomenda[]>();
    for (const e of filtradas) m.set(e.dataEntrega, [...(m.get(e.dataEntrega) ?? []), e]);
    return [...m.entries()];
  })();

  const consolidado = (() => {
    const m = new Map<string, { nome: string; quantidade: number; pedidos: Set<number>; dias: Map<string, number> }>();
    for (const e of validas) {
      if (!pendenteDeEntrega(e)) continue;
      for (const i of e.itens) {
        const chave = i.fichaId ?? normalizar(i.nome);
        const x = m.get(chave) ?? { nome: i.nome, quantidade: 0, pedidos: new Set<number>(), dias: new Map<string, number>() };
        x.quantidade += i.quantidade;
        x.pedidos.add(e.numero);
        x.dias.set(e.dataEntrega, (x.dias.get(e.dataEntrega) ?? 0) + i.quantidade);
        m.set(chave, x);
      }
    }
    return [...m.values()].sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, "pt-BR"));
  })();

  function limparFiltros() {
    setSituacao("ativas");
    setFProducao("");
    setFPagamento("");
    setFTipo("");
  }

  function verAtrasadas() {
    const mais = atrasadas.reduce((m, e) => (e.dataEntrega < m ? e.dataEntrega : m), hoje);
    setPeriodo("personalizado");
    setInicioP(mais);
    setFimP(somarDias(hoje, -1));
    setSituacao("a_entregar");
    setAba("pedidos");
  }

  async function imprimir() {
    const el = impressao.current?.firstElementChild as HTMLElement | null;
    if (el) await imprimirElemento(el, aba === "pedidos" ? "Encomendas" : "Produção consolidada");
  }

  const rotuloPeriodo = inicio === fim ? dataBr(inicio) : `${dataBr(inicio)} a ${dataBr(fim)}`;

  return (
    <>
      <section className="relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-strong p-5 text-primary-foreground sm:flex-row sm:items-center sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-highlight/10" />
        <div className="relative flex flex-1 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <ClipboardList className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Pedidos</h1>
            <p className="mt-0.5 text-sm text-primary-foreground/85">Volume, valor, prazo e produção num só lugar.</p>
          </div>
        </div>
        <Button variant="highlight" size="lg" className="relative h-11 px-5" onClick={() => setModal({ tipo: "nova" })}>
          <Plus data-icon="inline-start" />
          Nova encomenda
        </Button>
      </section>

      {/* Período */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div role="radiogroup" aria-label="Período" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:pb-0">
          {(Object.keys(PERIODOS) as Periodo[]).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={periodo === p}
              onClick={() => setPeriodo(p)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                periodo === p ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/15 hover:bg-muted",
              )}
            >
              {PERIODOS[p]}
            </button>
          ))}
        </div>
        {periodo === "personalizado" && (
          <div className="flex items-center gap-2">
            <CampoData aria-label="De" value={inicioP} onChange={(e) => e.target.value && setInicioP(e.target.value)} className="w-40" />
            <span className="text-sm text-muted-foreground">a</span>
            <CampoData aria-label="Até" value={fimP} onChange={(e) => e.target.value && setFimP(e.target.value)} className="w-40" />
          </div>
        )}
      </div>

      {atrasadas.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl bg-destructive/8 p-4 ring-1 ring-destructive/20 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <p className="flex-1 text-sm">
            <strong>{plural(atrasadas.length, "encomenda atrasada", "encomendas atrasadas")}</strong>: a data de entrega já passou e ainda não foram marcadas como entregues.
          </p>
          <Button variant="outline" size="sm" onClick={verAtrasadas}>
            Ver atrasadas
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={ClipboardList} rotulo="Encomendas" valor={String(validas.length)} detalhe={rotuloPeriodo} />
        <Indicador icone={Wallet} rotulo="Valor em encomendas" valor={formatarMoeda(valor)} detalhe={`${formatarMoeda(recebido)} já recebido`} />
        <Indicador icone={Receipt} rotulo="Ticket médio" valor={formatarMoeda(validas.length ? valor / validas.length : 0)} detalhe="por encomenda" />
        <Indicador icone={Truck} rotulo="A entregar" valor={String(aEntregar)} detalhe="pendentes de entrega" />
      </div>

      {/* Busca e filtros */}
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pedido, cliente ou produto" className="h-11 bg-card pl-9" />
          </div>
          <Button variant="outline" size="lg" className="h-11 bg-card" aria-expanded={filtros} onClick={() => setFiltros((f) => !f)}>
            <SlidersHorizontal data-icon="inline-start" />
            Filtrar
            {filtrosAtivos > 0 && <span className="ml-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{filtrosAtivos}</span>}
          </Button>
        </div>
        {filtros && (
          <div className="grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <Filtro rotulo="Situação">
              <SelectNativo aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value as Situacao)}>
                {(Object.keys(SITUACOES) as Situacao[]).map((s) => (
                  <option key={s} value={s}>
                    {SITUACOES[s]}
                  </option>
                ))}
              </SelectNativo>
            </Filtro>
            <Filtro rotulo="Produção">
              <SelectNativo aria-label="Produção" value={fProducao} onChange={(e) => setFProducao(e.target.value as Producao | "")}>
                <option value="">Todas</option>
                {ETAPAS_PRODUCAO.map((p) => (
                  <option key={p} value={p}>
                    {PRODUCAO[p].rotulo}
                  </option>
                ))}
              </SelectNativo>
            </Filtro>
            <Filtro rotulo="Pagamento">
              <SelectNativo aria-label="Pagamento" value={fPagamento} onChange={(e) => setFPagamento(e.target.value as Financeiro | "")}>
                <option value="">Todos</option>
                {(Object.keys(FINANCEIRO) as Financeiro[]).map((f) => (
                  <option key={f} value={f}>
                    {FINANCEIRO[f].rotulo}
                  </option>
                ))}
              </SelectNativo>
            </Filtro>
            <Filtro rotulo="Entrega">
              <SelectNativo aria-label="Tipo de entrega" value={fTipo} onChange={(e) => setFTipo(e.target.value as typeof fTipo)}>
                <option value="">Todas</option>
                <option value="retirada">Retirada</option>
                <option value="entrega">Entrega</option>
                <option value="nenhum">Não definido</option>
              </SelectNativo>
            </Filtro>
            <Button variant="ghost" disabled={!filtrosAtivos} onClick={limparFiltros}>
              Limpar filtros
            </Button>
          </div>
        )}
      </div>

      {/* Abas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex gap-1 rounded-full bg-card p-1 ring-1 ring-foreground/10">
          {(
            [
              ["pedidos", "Pedidos"],
              ["producao", "Produção consolidada"],
            ] as const
          ).map(([k, r]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={aba === k}
              onClick={() => setAba(k)}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                aba === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {r}
            </button>
          ))}
        </div>
        <Button variant="outline" className="bg-card" disabled={aba === "pedidos" ? !filtradas.length : !consolidado.length} onClick={imprimir}>
          <Printer data-icon="inline-start" />
          Imprimir lista
        </Button>
      </div>

      {aba === "pedidos" ? (
        grupos.length ? (
          <div className="flex flex-col gap-6">
            {grupos.map(([data, lista]) => {
              const soma = lista.filter((e) => !e.canceladaEm).reduce((s, e) => s + e.total, 0);
              return (
                <section key={data} className="flex flex-col gap-3">
                  <h2 className="flex items-center gap-3 text-sm">
                    <span className="font-bold tracking-wide uppercase">
                      {data === hoje ? "Hoje" : data === somarDias(hoje, 1) ? "Amanhã" : diaDaSemana(data)} — {dataCurta(data)}
                    </span>
                    <span className="text-muted-foreground">
                      <strong className="font-semibold text-foreground">{plural(lista.length, "encomenda", "encomendas")}</strong> · {formatarMoeda(soma)}
                    </span>
                    <span className="h-px flex-1 bg-border" aria-hidden />
                  </h2>
                  <div className="grid gap-3 xl:grid-cols-2">
                    {lista.map((e) => (
                      <CardPedido key={e.id} e={e} hoje={hoje} onModal={setModal} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <Vazio
            temEncomendas={encomendas.length > 0}
            onNova={() => setModal({ tipo: "nova" })}
            onLimpar={() => {
              setBusca("");
              limparFiltros();
              setPeriodo("mes");
            }}
          />
        )
      ) : consolidado.length ? (
        <section className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">O que produzir</h2>
            <p className="text-sm text-muted-foreground">Soma dos itens das encomendas ainda não entregues · {rotuloPeriodo}</p>
          </div>
          <ul className="divide-y">
            {consolidado.map((c) => (
              <li key={c.nome} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-lg font-bold tabular-nums text-primary max-sm:hidden">
                  {qtd(c.quantidade)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <span className="sm:hidden">{qtd(c.quantidade)}× </span>
                    {c.nome}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {plural(c.pedidos.size, "pedido", "pedidos")}: {[...c.pedidos].map((n) => `#${n}`).join(", ")}
                  </p>
                </div>
                <p className="flex flex-wrap gap-1.5 text-xs">
                  {[...c.dias.entries()]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([d, q]) => (
                      <span key={d} className="rounded-full bg-muted px-2 py-0.5 tabular-nums">
                        {dataCurta(d)}: {qtd(q)}
                      </span>
                    ))}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
          <ChefHat className="size-8 text-muted-foreground" />
          <p className="font-medium">Nada para produzir no período</p>
          <p className="text-sm text-muted-foreground">Os itens das encomendas ainda não entregues aparecem somados aqui.</p>
        </div>
      )}

      {/* Conteúdo da impressão (copiado para o iframe ao imprimir) */}
      <div ref={impressao} className="hidden">
        <Impressao aba={aba} grupos={grupos} consolidado={consolidado} periodo={rotuloPeriodo} />
      </div>

      {(modal?.tipo === "nova" || modal?.tipo === "editar") && (
        <ModalEncomenda
          encomenda={modal.tipo === "editar" ? modal.e : undefined}
          clientes={clientes}
          catalogo={catalogo}
          entrega={entrega}
          hoje={hoje}
          dataInicial={periodo === "hoje" ? hoje : undefined}
          onFechar={() => setModal(null)}
          onSalva={(t, d) => {
            setModal(null);
            notificar.sucesso(t, d);
          }}
        />
      )}
      {modal?.tipo === "excluir" && (
        <ModalExcluir
          item="encomenda"
          genero="f"
          nome={`#${modal.e.numero}${modal.e.clienteNome ? ` · ${modal.e.clienteNome}` : ""}`}
          consequencia="A encomenda, os itens, a linha do tempo e os recebimentos dela no Financeiro serão apagados. Para guardar o histórico, prefira cancelar."
          detalhes={[
            { rotulo: "Entrega", valor: dataBr(modal.e.dataEntrega) },
            { rotulo: "Total", valor: formatarMoeda(modal.e.total) },
          ]}
          excluir={() => excluirEncomenda(modal.e.id)}
          onFechar={() => setModal(null)}
          onConcluido={(t, d) => {
            setModal(null);
            notificar.sucesso(t, d);
          }}
        />
      )}
      {modal?.tipo === "tempo" && <ModalLinhaDoTempo e={modal.e} onFechar={() => setModal(null)} />}
      {modal?.tipo === "receber" && <ModalReceber e={modal.e} onFechar={() => setModal(null)} />}
      {modal?.tipo === "ordem" && (
        <ModalOrdemProducao encomenda={encomendas.find((x) => x.id === modal.e.id) ?? modal.e} onFechar={() => setModal(null)} />
      )}
    </>
  );
}

function Filtro({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{rotulo}</span>
      {children}
    </div>
  );
}

function Selo({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", className)}>{children}</span>;
}

function CardPedido({ e, hoje, onModal }: { e: Encomenda; hoje: string; onModal: (m: Modal) => void }) {
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const sit = situacaoEntrega(e, hoje);
  const fin = financeiro(e);
  const zap = linkWhatsapp(e.clienteWhatsapp, `Olá, ${e.clienteNome?.split(" ")[0] ?? ""}! Sobre a sua encomenda #${e.numero}:`);
  const falta = Math.max(0, e.total - e.valorRecebido);

  function executar(acao: () => Promise<{ ok: boolean; mensagem?: string; aviso?: string }>, sucesso: string) {
    iniciar(async () => {
      const r = await acao();
      if (r.ok && r.aviso) notificar.info("Financeiro", r.aviso);
      if (r.ok) notificar.sucesso(sucesso, `Encomenda #${e.numero}`);
      else notificar.erro("Não foi possível concluir", r.mensagem ?? "");
    });
  }

  return (
    <article className={cn("flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5", e.canceladaEm && "opacity-70")}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold tabular-nums">#{e.numero}</span>
            <User className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-semibold">{e.clienteNome ?? "Sem cliente"}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <CalendarClock className="size-4" />
            {dataBr(e.dataEntrega)}
            {e.horaEntrega && ` · ${e.horaEntrega}`}
            {e.tipoEntrega && ` · ${TIPOS_ENTREGA[e.tipoEntrega]}`}
          </p>
          {e.tipoEntrega === "entrega" && e.endereco && (
            <p className="mt-0.5 flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPin className="mt-px size-3.5 shrink-0" />
              {e.endereco}
            </p>
          )}
          <p className="mt-1 line-clamp-2 text-sm">{resumoItens(e.itens)}</p>
          {e.obsCliente && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">“{e.obsCliente}”</p>}
        </div>
        <div className="flex shrink-0 items-start gap-2">
          <div className="text-right">
            <p className="text-lg font-bold tabular-nums sm:text-xl">{formatarMoeda(e.total)}</p>
            {fin === "parcial" && <p className="text-xs text-muted-foreground tabular-nums">falta {formatarMoeda(falta)}</p>}
          </div>
          <div className="flex flex-col border-l pl-1">
            <button type="button" aria-label="Editar encomenda" onClick={() => onModal({ tipo: "editar", e })} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
              <Pencil className="size-4" />
            </button>
            <button type="button" aria-label="Excluir encomenda" onClick={() => onModal({ tipo: "excluir", e })} className="flex size-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10">
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Selo className={PRODUCAO[e.producao].classe}>{PRODUCAO[e.producao].rotulo}</Selo>
        <Selo className={SITUACAO_ENTREGA[sit].classe}>{SITUACAO_ENTREGA[sit].rotulo}</Selo>
        <span className="flex items-center gap-1.5 px-1 text-xs font-medium">
          <span className={cn("size-2 rounded-full", FINANCEIRO[fin].ponto)} />
          {FINANCEIRO[fin].rotulo}
          {fin !== "pendente" && e.formaPagamento && <span className="font-normal text-muted-foreground">· {FORMAS[e.formaPagamento]}</span>}
        </span>
      </div>

      {e.canceladaEm ? (
        <Button variant="outline" size="lg" className="h-10" disabled={pendente} onClick={() => executar(() => cancelarEncomenda(e.id, false), "Encomenda reativada")}>
          <RotateCcw data-icon="inline-start" />
          Reativar encomenda
        </Button>
      ) : e.entregueEm ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-success/8 px-3 py-2 text-sm text-success">
          <span className="flex items-center gap-2 font-medium">
            <Check className="size-4" />
            Entregue
          </span>
          <button type="button" disabled={pendente} onClick={() => executar(() => marcarEntregue(e.id, false), "Entrega desfeita")} className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline">
            Desfazer
          </button>
        </div>
      ) : (
        <Button size="lg" className="h-10" disabled={pendente} onClick={() => executar(() => marcarEntregue(e.id, true), "Marcada como entregue")}>
          {pendente ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <ArrowRight data-icon="inline-start" />}
          Marcar como entregue
        </Button>
      )}

      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        <AcaoLink icone={ClipboardList} onClick={() => onModal({ tipo: "ordem", e })}>
          Ordem de produção
        </AcaoLink>
        <AcaoLink icone={History} onClick={() => onModal({ tipo: "tempo", e })}>
          Linha do tempo
        </AcaoLink>
        {!e.canceladaEm && fin !== "pago" && (
          <AcaoLink icone={CircleDollarSign} onClick={() => onModal({ tipo: "receber", e })}>
            Receber {formatarMoeda(falta)}
          </AcaoLink>
        )}
        {zap && (
          <AcaoLink icone={MessageCircle} href={zap}>
            WhatsApp
          </AcaoLink>
        )}
        {!e.canceladaEm && !e.entregueEm && (
          <AcaoLink
            icone={Ban}
            onClick={() =>
              notificar.confirmar({
                id: `cancelar-${e.id}`,
                mensagem: `Cancelar a encomenda #${e.numero}? Ela continua no histórico, e o que foi recebido sai do Financeiro.`,
                confirmar: "Cancelar encomenda",
                cancelar: "Voltar",
                aoConfirmar: () => executar(() => cancelarEncomenda(e.id, true), "Encomenda cancelada"),
              })
            }
          >
            Cancelar
          </AcaoLink>
        )}
      </div>

      {!e.canceladaEm && (
        <div className="border-t pt-2">
          <button type="button" aria-expanded={aberto} onClick={() => setAberto((a) => !a)} className="flex w-full items-center gap-2 rounded-lg py-1 text-sm">
            <ChefHat className="size-4 text-muted-foreground" />
            Controle de produção
            <Selo className={PRODUCAO[e.producao].classe}>{PRODUCAO[e.producao].rotulo}</Selo>
            <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", aberto && "rotate-180")} />
          </button>
          {aberto && (
            <ol className="mt-2 grid grid-cols-3 gap-2">
              {ETAPAS_PRODUCAO.map((p, i) => {
                const atual = ETAPAS_PRODUCAO.indexOf(e.producao);
                const feito = i <= atual;
                return (
                  <li key={p}>
                    <button
                      type="button"
                      disabled={pendente || p === e.producao || !!e.entregueEm}
                      onClick={() => executar(() => mudarProducao(e.id, p), `Produção: ${PRODUCAO[p].rotulo}`)}
                      className={cn(
                        "flex w-full flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-medium ring-1 transition-colors disabled:cursor-default",
                        feito ? "bg-primary-soft text-primary ring-primary/30" : "ring-foreground/10 hover:bg-muted",
                      )}
                    >
                      <span className={cn("flex size-6 items-center justify-center rounded-full text-[11px]", feito ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                        {feito ? <Check className="size-3.5" /> : i + 1}
                      </span>
                      {PRODUCAO[p].rotulo}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {aberto && e.obsInterna && <p className="mt-2 rounded-lg bg-highlight-soft/60 px-3 py-2 text-xs">Equipe: {e.obsInterna}</p>}
        </div>
      )}
    </article>
  );
}

function AcaoLink({
  icone: Icone,
  onClick,
  href,
  children,
}: {
  icone: typeof History;
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const classe = "flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classe}>
      <Icone className="size-4" />
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={classe}>
      <Icone className="size-4" />
      {children}
    </button>
  );
}

function Vazio({ temEncomendas, onNova, onLimpar }: { temEncomendas: boolean; onNova: () => void; onLimpar: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
      <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
        <Package className="size-6" />
      </span>
      <p className="font-medium">{temEncomendas ? "Nenhuma encomenda neste período" : "Nenhuma encomenda ainda"}</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {temEncomendas ? "Troque o período, a busca ou os filtros." : "Lance a primeira encomenda: cliente, data de entrega, itens e pagamento."}
      </p>
      <div className="flex gap-2">
        {temEncomendas && (
          <Button variant="outline" onClick={onLimpar}>
            Limpar filtros
          </Button>
        )}
        <Button variant="highlight" onClick={onNova}>
          <Plus data-icon="inline-start" />
          Nova encomenda
        </Button>
      </div>
    </div>
  );
}

/** Recebe o que falta da encomenda, com a forma de pagamento (vai para o Financeiro). */
function ModalReceber({ e, onFechar }: { e: Encomenda; onFechar: () => void }) {
  const [forma, setForma] = useState<FormaPagamento | "">(e.formaPagamento ?? "");
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();
  const falta = Math.max(0, e.total - e.valorRecebido);

  function confirmar() {
    iniciar(async () => {
      const r = await receberRestante(e.id, forma || undefined);
      if (!r.ok) return setErro(r.mensagem);
      if (r.aviso) notificar.info("Financeiro", r.aviso);
      notificar.sucesso("Pagamento registrado", `Encomenda #${e.numero} · ${formatarMoeda(falta)}`);
      onFechar();
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <ModalCabecalho tipo="entrada" icone={CircleDollarSign} titulo={`Receber ${formatarMoeda(falta)}`} descricao={`Encomenda #${e.numero}${e.clienteNome ? ` · ${e.clienteNome}` : ""}`} />
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rec-forma" className="text-sm font-medium">
              Forma de pagamento
            </label>
            <SelectNativo id="rec-forma" value={forma} onChange={(ev) => setForma(ev.target.value as FormaPagamento | "")}>
              <option value="">Não informada</option>
              {(Object.keys(FORMAS) as FormaPagamento[]).map((f) => (
                <option key={f} value={f}>
                  {FORMAS[f]}
                </option>
              ))}
            </SelectNativo>
          </div>
          <p className="text-sm text-muted-foreground">Entra no Financeiro como recebimento pago, na conta padrão, em Vendas › Encomendas.</p>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
          <Button variant="outline" size="lg" className="h-11 sm:flex-1" onClick={onFechar}>
            Voltar
          </Button>
          <Button size="lg" className="h-11 sm:flex-1" disabled={salvando} onClick={confirmar}>
            {salvando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Check data-icon="inline-start" />}
            Recebido
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ModalLinhaDoTempo({ e, onFechar }: { e: Encomenda; onFechar: () => void }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  useEffect(() => {
    let vivo = true;
    void linhaDoTempo(e.id).then((l) => vivo && setEventos(l));
    return () => {
      vivo = false;
    };
  }, [e.id]);
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md">
        <ModalCabecalho tipo="editar" icone={History} titulo="Linha do tempo" descricao={`Encomenda #${e.numero}${e.clienteNome ? ` · ${e.clienteNome}` : ""}`} />
        <div className="p-5 sm:p-6">
          {!eventos ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Carregando…
            </p>
          ) : eventos.length ? (
            <ol className="relative flex flex-col gap-4 border-l-2 border-primary/20 pl-5">
              {eventos.map((ev) => (
                <li key={ev.id} className="relative">
                  <span className="absolute top-1 -left-[27px] size-3 rounded-full bg-primary ring-4 ring-card" />
                  <p className="text-sm font-medium">{ev.descricao}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(ev.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Sem registros.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Lista para imprimir (só texto e tabelas, sem botões). */
function Impressao({
  aba,
  grupos,
  consolidado,
  periodo,
}: {
  aba: "pedidos" | "producao";
  grupos: [string, Encomenda[]][];
  consolidado: { nome: string; quantidade: number; pedidos: Set<number>; dias: Map<string, number> }[];
  periodo: string;
}) {
  const celula = "border border-gray-300 px-2 py-1 text-left align-top";
  return (
    <div className="text-[11px] text-black">
      <h1 className="text-lg font-bold">{aba === "pedidos" ? "Encomendas" : "Produção consolidada"}</h1>
      <p className="mb-3 text-gray-600">{periodo}</p>
      {aba === "pedidos" ? (
        grupos.map(([data, lista]) => (
          <div key={data} className="mb-4 break-inside-avoid">
            <h2 className="mb-1 font-bold uppercase">
              {diaDaSemana(data)} — {dataBr(data)}
            </h2>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  {["#", "Cliente", "Hora / tipo", "Itens", "Total", "Pagamento", "Observações"].map((t) => (
                    <th key={t} className={celula}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lista.map((e) => (
                  <tr key={e.id} className={e.canceladaEm ? "text-gray-400 line-through" : ""}>
                    <td className={celula}>{e.numero}</td>
                    <td className={celula}>{e.clienteNome ?? "–"}</td>
                    <td className={celula}>
                      {e.horaEntrega ?? ""} {e.tipoEntrega ? TIPOS_ENTREGA[e.tipoEntrega] : ""}
                      {e.tipoEntrega === "entrega" && e.endereco ? ` · ${e.endereco}` : ""}
                    </td>
                    <td className={celula}>{resumoItens(e.itens)}</td>
                    <td className={celula}>{formatarMoeda(e.total)}</td>
                    <td className={celula}>{FINANCEIRO[financeiro(e)].rotulo}</td>
                    <td className={celula}>{[e.obsCliente, e.obsInterna].filter(Boolean).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-100">
              {["Qtd", "Produto", "Pedidos", "Por dia"].map((t) => (
                <th key={t} className={celula}>
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {consolidado.map((c) => (
              <tr key={c.nome}>
                <td className={celula}>{qtd(c.quantidade)}</td>
                <td className={celula}>{c.nome}</td>
                <td className={celula}>{[...c.pedidos].map((n) => `#${n}`).join(", ")}</td>
                <td className={celula}>
                  {[...c.dias.entries()]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([d, q]) => `${dataCurta(d)}: ${qtd(q)}`)
                    .join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
