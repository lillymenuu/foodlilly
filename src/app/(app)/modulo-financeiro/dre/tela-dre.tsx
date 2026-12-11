"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChartNoAxesColumn,
  ChevronRight,
  CircleAlert,
  FileSpreadsheet,
  HeartPulse,
  Landmark,
  LayoutDashboard,
  LoaderCircle,
  Percent,
  Plus,
  Scale,
  ShoppingCart,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { CampoData } from "@/components/campo-data";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Abas } from "@/components/graficos-base";
import { notificar } from "@/components/notificacoes";
import { NumeroAnimado } from "@/components/numero-animado";
import { Button } from "@/components/ui/button";
import { formatarMoeda, formatarPercentual } from "@/lib/numero-br";

import { principalPorChave } from "../contas/catalogo-categorias";
import type { ContaOpcao } from "../gastos-recebimentos/tipos";
import {
  LINHAS,
  REFERENCIAS,
  curvaAbc,
  filtrarRegime,
  montarDre,
  saude,
  type Dre,
  type LancamentoDre,
  type Nivel,
  type Regime,
} from "./calculo";
import { CORES_CASCATA, Cascata, passosDaCascata } from "./cascata";

type Props = {
  contas: ContaOpcao[];
  conta: string | null;
  periodo: { inicio: string; fim: string };
  anterior: { inicio: string; fim: string };
  regime: Regime;
  hoje: string;
  lancamentos: LancamentoDre[];
  lancamentosAnteriores: LancamentoDre[];
};

const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const ultimoDia = (d: string) =>
  new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).toISOString().slice(0, 10);
const somarMeses = (d: string, n: number) =>
  new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);
const pct = (f: number | null) => (f === null ? "–" : formatarPercentual(f));

const NIVEIS: Record<Nivel, { rotulo: string; selo: string; texto: string; barra: string }> = {
  bom: { rotulo: "Saudável", selo: "bg-success/10 text-success", texto: "text-success", barra: "bg-success" },
  atencao: {
    rotulo: "Atenção",
    selo: "bg-highlight-soft text-highlight-foreground",
    texto: "text-amber-700",
    barra: "bg-highlight",
  },
  critico: { rotulo: "Crítico", selo: "bg-destructive/10 text-destructive", texto: "text-destructive", barra: "bg-destructive" },
};

export function TelaDre(p: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [carregando, start] = useTransition();
  const [datas, setDatas] = useState(p.periodo);
  const [aba, setAba] = useState<"geral" | "detalhado">("geral");
  // Período novo vindo do servidor: os campos de data acompanham.
  const [ultimoPeriodo, setUltimoPeriodo] = useState(p.periodo);
  if (ultimoPeriodo !== p.periodo) {
    setUltimoPeriodo(p.periodo);
    setDatas(p.periodo);
  }

  function navegar(muda: { inicio?: string; fim?: string; conta?: string | null; regime?: Regime }) {
    const q = new URLSearchParams();
    q.set("inicio", muda.inicio ?? p.periodo.inicio);
    q.set("fim", muda.fim ?? p.periodo.fim);
    const conta = muda.conta === undefined ? p.conta : muda.conta;
    if (conta) q.set("conta", conta);
    if ((muda.regime ?? p.regime) === "competencia") q.set("regime", "competencia");
    start(() => router.replace(`${pathname}?${q}`, { scroll: false }));
  }

  const mesAtual = `${p.hoje.slice(0, 7)}-01`;
  const atalhos = [
    { rotulo: "Mês atual", inicio: mesAtual, fim: ultimoDia(mesAtual) },
    { rotulo: "Mês passado", inicio: somarMeses(mesAtual, -1), fim: ultimoDia(somarMeses(mesAtual, -1)) },
    { rotulo: "Últimos 3 meses", inicio: somarMeses(mesAtual, -2), fim: ultimoDia(mesAtual) },
    { rotulo: "Últimos 6 meses", inicio: somarMeses(mesAtual, -5), fim: ultimoDia(mesAtual) },
    { rotulo: "Este ano", inicio: `${p.hoje.slice(0, 4)}-01-01`, fim: `${p.hoje.slice(0, 4)}-12-31` },
  ];

  const doRegime = useMemo(() => filtrarRegime(p.lancamentos, p.regime), [p.lancamentos, p.regime]);
  const dre = useMemo(() => montarDre(doRegime), [doRegime]);
  const ant = useMemo(
    () => montarDre(filtrarRegime(p.lancamentosAnteriores, p.regime)),
    [p.lancamentosAnteriores, p.regime],
  );
  const pendentes = p.regime === "caixa" ? p.lancamentos.length - doRegime.length : 0;

  if (p.contas.length === 0) {
    return (
      <section className="flex flex-col items-center gap-4 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Landmark className="size-7" />
        </span>
        <div>
          <h1 className="text-xl font-semibold">Cadastre uma conta para começar</h1>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            A DRE é montada com os gastos e recebimentos lançados nas suas contas.
          </p>
        </div>
        <Button variant="highlight" size="lg" render={<Link href="/modulo-financeiro/contas" />}>
          <Plus data-icon="inline-start" />
          Cadastrar conta
        </Button>
      </section>
    );
  }

  return (
    <>
      {/* Topo */}
      <section className="relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-strong p-5 text-primary-foreground sm:p-6 lg:flex-row lg:items-center">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-highlight/10" />
        <div className="relative flex flex-1 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <FileSpreadsheet className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Demonstração do resultado (DRE)</h1>
            <p className="mt-0.5 text-sm text-primary-foreground/85">
              Quanto o negócio vendeu, gastou e lucrou no período.
            </p>
          </div>
        </div>
        <div className="relative lg:w-72">
          <label htmlFor="dre-conta" className="mb-1 block text-xs font-medium text-primary-foreground/85">
            Conta
          </label>
          <SelectNativo
            id="dre-conta"
            value={p.conta ?? ""}
            onChange={(e) => navegar({ conta: e.target.value || null })}
            className="bg-white text-foreground"
          >
            <option value="">Todas as contas (consolidado)</option>
            {p.contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
                {c.padrao ? " (padrão)" : ""}
              </option>
            ))}
          </SelectNativo>
        </div>
      </section>

      {/* Período e regime */}
      <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {atalhos.map((a) => {
              const ativo = a.inicio === p.periodo.inicio && a.fim === p.periodo.fim;
              return (
                <button
                  key={a.rotulo}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => navegar({ inicio: a.inicio, fim: a.fim })}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    ativo
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "bg-card ring-foreground/10 hover:ring-foreground/30",
                  )}
                >
                  {a.rotulo}
                </button>
              );
            })}
          </div>
          <Abas
            rotulo="O que entra na DRE"
            opcoes={{ caixa: "Só pagos", competencia: "Pagos e a pagar" }}
            valor={p.regime}
            onValor={(regime) => navegar({ regime })}
          />
        </div>
        <form
          className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (datas.inicio && datas.fim && datas.inicio <= datas.fim) navegar(datas);
            else notificar.erro("Período inválido", "A data de início deve ser antes da data de fim.");
          }}
        >
          <label className="flex flex-col gap-1 text-xs font-medium">
            Data de início
            <CampoData value={datas.inicio} onChange={(e) => setDatas((d) => ({ ...d, inicio: e.target.value }))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Data de fim
            <CampoData value={datas.fim} onChange={(e) => setDatas((d) => ({ ...d, fim: e.target.value }))} />
          </label>
          <Button type="submit" variant="outline" className="h-10">
            Filtrar
          </Button>
        </form>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {carregando && <LoaderCircle className="size-3.5 animate-spin" />}
          {p.regime === "caixa"
            ? "Considera só o que já foi pago ou recebido."
            : "Considera tudo pela data do lançamento, pago ou a pagar."}{" "}
          Comparação com {dataBr(p.anterior.inicio)} a {dataBr(p.anterior.fim)}.
        </p>
      </section>

      {/* Abas */}
      <div role="tablist" aria-label="Visualização" className="grid grid-cols-2 gap-3">
        {(
          [
            ["geral", "Visão geral", "Indicadores e saúde financeira", LayoutDashboard],
            ["detalhado", "DRE detalhada", "Demonstrativo linha a linha", FileSpreadsheet],
          ] as const
        ).map(([k, titulo, descricao, Icone]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={aba === k}
            onClick={() => setAba(k)}
            className={cn(
              "flex items-center justify-center gap-3 rounded-2xl px-3 py-3 text-left ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:py-4",
              aba === k
                ? "bg-primary-soft text-primary ring-primary/40"
                : "bg-card ring-foreground/10 hover:ring-foreground/25",
            )}
          >
            <Icone className="size-5 shrink-0" />
            <span>
              <span className="block text-sm font-semibold">{titulo}</span>
              <span className={cn("hidden text-xs sm:block", aba === k ? "text-primary/80" : "text-muted-foreground")}>
                {descricao}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className={cn("flex flex-col gap-6 transition-opacity", carregando && "opacity-60")}>
        {dre.lancamentos === 0 ? (
          <SemLancamentos pendentes={pendentes} onCompetencia={() => navegar({ regime: "competencia" })} />
        ) : aba === "geral" ? (
          <VisaoGeral dre={dre} ant={ant} lancamentos={doRegime} />
        ) : (
          <Detalhada dre={dre} ant={ant} />
        )}
        {dre.lancamentos > 0 && pendentes > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-highlight-soft px-4 py-3 text-sm text-highlight-foreground">
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              {pendentes} {pendentes === 1 ? "lançamento ainda não pago ficou" : "lançamentos ainda não pagos ficaram"} de
              fora.{" "}
              <button type="button" onClick={() => navegar({ regime: "competencia" })} className="font-semibold underline underline-offset-2">
                Ver pagos e a pagar
              </button>
            </span>
          </p>
        )}
      </div>
    </>
  );
}

function SemLancamentos({ pendentes, onCompetencia }: { pendentes: number; onCompetencia: () => void }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
      <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
        <CircleAlert className="size-6" />
      </span>
      <h2 className="font-semibold">Nenhum lançamento no período</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {pendentes > 0
          ? `Há ${pendentes} ${pendentes === 1 ? "lançamento" : "lançamentos"} neste período, mas ainda não ${pendentes === 1 ? "foi marcado" : "foram marcados"} como pago.`
          : "Lance as vendas e os gastos em Gastos e recebimentos para ver o resultado aqui."}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {pendentes > 0 && (
          <Button variant="outline" onClick={onCompetencia}>
            Ver pagos e a pagar
          </Button>
        )}
        <Button variant="highlight" render={<Link href="/modulo-financeiro/gastos-recebimentos" />}>
          Ir para Gastos e recebimentos
        </Button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Variação

/** Variação em relação ao período anterior; `melhorMaior` decide a cor (custos sobem = ruim). */
function Variacao({ atual, anterior, melhorMaior = true }: { atual: number; anterior: number; melhorMaior?: boolean }) {
  if (anterior === 0) return null;
  const v = (atual - anterior) / Math.abs(anterior);
  if (!Number.isFinite(v) || Math.abs(v) < 0.0005) return null;
  const bom = melhorMaior ? v > 0 : v < 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        bom ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
      )}
      title="Em relação ao período anterior"
    >
      {v > 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
      {formatarPercentual(Math.abs(v), 1)}
    </span>
  );
}

// ------------------------------------------------------------------ Visão geral

function CardIndicador({
  icone: Icone,
  titulo,
  valor,
  nivel,
  children,
}: {
  icone: LucideIcon;
  titulo: string;
  valor: React.ReactNode;
  nivel?: Nivel | null;
  children?: React.ReactNode;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-10 items-center justify-center rounded-xl bg-muted">
          <Icone className="size-5" strokeWidth={1.75} />
        </span>
        {nivel && (
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", NIVEIS[nivel].selo)}>
            {NIVEIS[nivel].rotulo}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{titulo}</p>
        <p className="mt-1 truncate text-xl font-bold sm:text-2xl">{valor}</p>
      </div>
      {children && <div className="mt-auto text-xs text-muted-foreground">{children}</div>}
    </article>
  );
}

/** Barra de 0 a 100% com o valor e as faixas de referência. */
function Medidor({ fracao, nivel, marcas }: { fracao: number | null; nivel: Nivel | null; marcas: number[] }) {
  const largura = fracao === null ? 0 : Math.min(Math.max(fracao, 0), 1) * 100;
  return (
    <div className="relative h-2 rounded-full bg-muted" aria-hidden>
      <div className={cn("h-full rounded-full", nivel ? NIVEIS[nivel].barra : "bg-primary")} style={{ width: `${largura}%` }} />
      {marcas.map((m) => (
        <span key={m} className="absolute -top-0.5 h-3 w-0.5 rounded bg-foreground/30" style={{ left: `${m * 100}%` }} />
      ))}
    </div>
  );
}

function VisaoGeral({ dre, ant, lancamentos }: { dre: Dre; ant: Dre; lancamentos: LancamentoDre[] }) {
  const s = saude(dre);
  const moeda = (v: number) => <NumeroAnimado valor={v} formato={formatarMoeda} />;

  return (
    <>
      {/* Saúde */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <CardIndicador
          icone={HeartPulse}
          titulo="Situação"
          valor={
            <span className={s.geral ? NIVEIS[s.geral].texto : undefined}>
              {s.geral ? NIVEIS[s.geral].rotulo : "–"}
            </span>
          }
        >
          {dre.pontoEquilibrio !== null ? (
            <>
              Ponto de equilíbrio: <strong className="text-foreground">{formatarMoeda(dre.pontoEquilibrio)}</strong> de
              vendas
            </>
          ) : (
            "Sem margem para calcular o ponto de equilíbrio"
          )}
        </CardIndicador>
        <CardIndicador icone={ShoppingCart} titulo="CMV" valor={pct(dre.pct.cmv)} nivel={s.cmv}>
          <div className="flex flex-col gap-1.5">
            <Medidor fracao={dre.pct.cmv} nivel={s.cmv} marcas={[REFERENCIAS.cmv.bom, REFERENCIAS.cmv.atencao]} />
            <span>{formatarMoeda(dre.cmv)} · ideal até 35%</span>
          </div>
        </CardIndicador>
        <CardIndicador
          icone={Percent}
          titulo="Margem de contribuição"
          valor={pct(dre.pct.margemContribuicao)}
          nivel={s.margemContribuicao}
        >
          <div className="flex flex-col gap-1.5">
            <Medidor
              fracao={dre.pct.margemContribuicao}
              nivel={s.margemContribuicao}
              marcas={[REFERENCIAS.margemContribuicao.atencao, REFERENCIAS.margemContribuicao.bom]}
            />
            <span>{formatarMoeda(dre.margemContribuicao)} · ideal a partir de 50%</span>
          </div>
        </CardIndicador>
        <CardIndicador
          icone={Scale}
          titulo="Margem líquida"
          valor={<span className={dre.resultadoLiquido < 0 ? "text-destructive" : undefined}>{pct(dre.pct.margemLiquida)}</span>}
        >
          Resultado: <strong className="text-foreground">{formatarMoeda(dre.resultadoLiquido)}</strong>
        </CardIndicador>
      </div>

      {/* Valores */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CardValor titulo="Receita líquida" valor={moeda(dre.receitaLiquida)} variacao={<Variacao atual={dre.receitaLiquida} anterior={ant.receitaLiquida} />}>
          <Linha rotulo="Receita bruta" valor={dre.receitaBruta} />
          <Linha rotulo="(−) Impostos" valor={dre.impostos} />
        </CardValor>
        <CardValor titulo="Lucro bruto" valor={moeda(dre.lucroBruto)} variacao={<Variacao atual={dre.lucroBruto} anterior={ant.lucroBruto} />}>
          <Linha rotulo="(−) CMV" valor={dre.cmv} />
          <Linha rotulo="% da receita" texto={pct(dre.receitaBruta ? dre.lucroBruto / dre.receitaBruta : null)} />
        </CardValor>
        <CardValor
          titulo="Gastos variáveis"
          valor={moeda(dre.cmv + dre.custosVenda)}
          variacao={<Variacao atual={dre.cmv + dre.custosVenda} anterior={ant.cmv + ant.custosVenda} melhorMaior={false} />}
        >
          <Linha rotulo="CMV" valor={dre.cmv} />
          <Linha rotulo="Custos de venda e entrega" valor={dre.custosVenda} />
        </CardValor>
        <CardValor
          titulo="Resultado líquido"
          destaque={dre.resultadoLiquido >= 0 ? "positivo" : "negativo"}
          valor={moeda(dre.resultadoLiquido)}
          variacao={<Variacao atual={dre.resultadoLiquido} anterior={ant.resultadoLiquido} />}
        >
          <Linha rotulo="Resultado operacional" valor={dre.resultadoOperacional} />
          {(dre.receitasNaoOperacionais > 0 || dre.investimentos > 0) && (
            <Linha rotulo="Não operacional" valor={dre.receitasNaoOperacionais - dre.investimentos} />
          )}
        </CardValor>
      </div>

      {/* Cascata + despesas fixas */}
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Da receita ao resultado</h2>
              <p className="text-sm text-muted-foreground">O caminho do dinheiro vendido até o que sobra</p>
            </div>
            <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              {(
                [
                  ["total", "Totais"],
                  ["saida", "Saídas"],
                  ["entrada", "Entradas"],
                ] as const
              )
                .filter(([k]) => passosDaCascata(dre).some((p) => p.tipo === k))
                .map(([k, r]) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm" style={{ background: CORES_CASCATA[k] }} />
                  {r}
                </li>
              ))}
            </ul>
          </div>
          <Cascata dre={dre} />
        </section>
        <DespesasFixas dre={dre} />
      </div>

      <CurvaAbc lancamentos={lancamentos} />
    </>
  );
}

function Linha({ rotulo, valor, texto }: { rotulo: string; valor?: number; texto?: string }) {
  return (
    <p className="flex items-baseline justify-between gap-2">
      <span className="truncate">{rotulo}</span>
      <span className="shrink-0 font-medium text-foreground tabular-nums">{texto ?? formatarMoeda(valor ?? 0)}</span>
    </p>
  );
}

function CardValor({
  titulo,
  valor,
  variacao,
  destaque,
  children,
}: {
  titulo: string;
  valor: React.ReactNode;
  variacao?: React.ReactNode;
  destaque?: "positivo" | "negativo";
  children: React.ReactNode;
}) {
  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5",
        destaque === "positivo" && "border-success/30 bg-success/5",
        destaque === "negativo" && "border-destructive/30 bg-destructive/5",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{titulo}</p>
        {variacao}
      </div>
      <p
        className={cn(
          "truncate text-2xl font-bold",
          destaque === "positivo" && "text-success",
          destaque === "negativo" && "text-destructive",
        )}
      >
        {valor}
      </p>
      <div className="mt-auto flex flex-col gap-1 border-t pt-3 text-xs text-muted-foreground">{children}</div>
    </article>
  );
}

function DespesasFixas({ dre }: { dre: Dre }) {
  const itens = LINHAS.fixas
    .map((k) => ({ chave: k, nome: principalPorChave(k)?.nome ?? k, total: dre.linhas.get(k)?.total ?? 0 }))
    .filter((i) => i.total > 0)
    .sort((a, b) => b.total - a.total);
  const maior = itens[0]?.total ?? 0;
  const nivel = saude(dre).despesasFixas;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Despesas fixas</h2>
          <p className="text-sm text-muted-foreground">
            {formatarMoeda(dre.despesasFixas)} · {pct(dre.pct.despesasFixas)} da receita
          </p>
        </div>
        {nivel && (
          <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", NIVEIS[nivel].selo)}>
            {NIVEIS[nivel].rotulo}
          </span>
        )}
      </div>
      {itens.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma despesa fixa no período.</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {itens.map((i) => (
            <li key={i.chave}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{i.nome}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold">{formatarMoeda(i.total)}</span>
                  {dre.receitaBruta > 0 && (
                    <span className="text-muted-foreground"> · {formatarPercentual(i.total / dre.receitaBruta)}</span>
                  )}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-soft">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max((i.total / maior) * 100, 2)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto text-xs text-muted-foreground">Referência: até 30% da receita.</p>
    </section>
  );
}

const CLASSES = {
  A: { rotulo: "A", dica: "80% do valor", classe: "bg-primary text-primary-foreground" },
  B: { rotulo: "B", dica: "próximos 15%", classe: "bg-primary/60 text-primary-foreground" },
  C: { rotulo: "C", dica: "últimos 5%", classe: "bg-primary-soft text-primary" },
};

function CurvaAbc({ lancamentos }: { lancamentos: LancamentoDre[] }) {
  const [por, setPor] = useState<"subcategoria" | "fornecedor">("subcategoria");
  const itens = useMemo(() => curvaAbc(lancamentos, por), [lancamentos, por]);
  const total = itens.reduce((s, i) => s + i.total, 0);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-foreground">
            <ShoppingCart className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">Curva ABC dos gastos variáveis</h2>
            <p className="text-sm text-muted-foreground">
              Onde está o peso do CMV e dos custos de venda{total > 0 ? ` (${formatarMoeda(total)})` : ""}
            </p>
          </div>
        </div>
        <Abas
          rotulo="Agrupar por"
          opcoes={{ subcategoria: "Categoria", fornecedor: "Fornecedor" }}
          valor={por}
          onValor={setPor}
        />
      </div>
      {itens.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum gasto variável no período.</p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {Object.values(CLASSES).map((c) => (
              <li key={c.rotulo} className="flex items-center gap-1.5">
                <span className={cn("flex size-5 items-center justify-center rounded-md text-[11px] font-bold", c.classe)}>
                  {c.rotulo}
                </span>
                {c.dica}
              </li>
            ))}
          </ul>
          <ul className="flex flex-col divide-y">
            {itens.slice(0, 15).map((i) => (
              <li key={i.nome} className="flex items-center gap-3 py-2.5">
                <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold", CLASSES[i.classe].classe)}>
                  {i.classe}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{i.nome}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatarMoeda(i.total)}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(i.fracao * 100, 1.5)}%` }} />
                    </div>
                    <span className="shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatarPercentual(i.fracao)} · {formatarPercentual(i.acumulado, 0)} acum.
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {itens.length > 15 && (
            <p className="text-xs text-muted-foreground">E mais {itens.length - 15} itens de menor valor.</p>
          )}
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ DRE detalhada

type LinhaTabela = {
  id: string;
  rotulo: string;
  sinal?: "+" | "−" | "=";
  valor: number;
  anterior: number;
  /** Para a cor da variação: receitas e resultados sobem = bom. */
  melhorMaior: boolean;
  total?: boolean;
  filhos?: LinhaTabela[];
};

/** Linha de uma ou mais principais, com as subcategorias (ou as principais) como filhos. */
function linhaDe(
  id: string,
  rotulo: string,
  chaves: readonly string[],
  dre: Dre,
  ant: Dre,
  sinal: "+" | "−",
  melhorMaior: boolean,
): LinhaTabela {
  const valor = chaves.reduce((s, k) => s + (dre.linhas.get(k)?.total ?? 0), 0);
  const anterior = chaves.reduce((s, k) => s + (ant.linhas.get(k)?.total ?? 0), 0);
  let filhos: LinhaTabela[];
  if (chaves.length === 1) {
    const atual = dre.linhas.get(chaves[0])?.subcategorias ?? [];
    const antes = ant.linhas.get(chaves[0])?.subcategorias ?? [];
    const nomes = [...new Set([...atual.map((s) => s.nome), ...antes.map((s) => s.nome)])];
    filhos = nomes
      .map((nome) => ({
        id: `${id}:${nome}`,
        rotulo: nome,
        valor: atual.find((s) => s.nome === nome)?.total ?? 0,
        anterior: antes.find((s) => s.nome === nome)?.total ?? 0,
        melhorMaior,
      }))
      .sort((a, b) => b.valor - a.valor);
  } else {
    filhos = chaves
      .filter((k) => dre.linhas.has(k) || ant.linhas.has(k))
      .map((k) => linhaDe(`${id}:${k}`, principalPorChave(k)?.nome ?? dre.linhas.get(k)?.nome ?? k, [k], dre, ant, sinal, melhorMaior))
      .map((l) => ({ ...l, sinal: undefined }))
      .sort((a, b) => b.valor - a.valor);
  }
  return { id, rotulo, sinal, valor, anterior, melhorMaior, filhos };
}

function Detalhada({ dre, ant }: { dre: Dre; ant: Dre }) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const total = (id: string, rotulo: string, valor: number, anterior: number): LinhaTabela => ({
    id,
    rotulo,
    sinal: "=",
    valor,
    anterior,
    melhorMaior: true,
    total: true,
  });

  const linhas: LinhaTabela[] = [
    linhaDe("bruta", "Receita bruta", LINHAS.receitaBruta, dre, ant, "+", true),
    linhaDe("impostos", "Impostos sobre vendas", LINHAS.impostos, dre, ant, "−", false),
    total("liquida", "Receita líquida", dre.receitaLiquida, ant.receitaLiquida),
    linhaDe("cmv", "CMV (custo das mercadorias)", LINHAS.cmv, dre, ant, "−", false),
    total("bruto", "Lucro bruto", dre.lucroBruto, ant.lucroBruto),
    linhaDe("venda", "Custos de venda e entrega", LINHAS.custosVenda, dre, ant, "−", false),
    total("contribuicao", "Margem de contribuição", dre.margemContribuicao, ant.margemContribuicao),
    linhaDe("fixas", "Despesas fixas", LINHAS.fixas, dre, ant, "−", false),
    total("operacional", "Resultado operacional", dre.resultadoOperacional, ant.resultadoOperacional),
    linhaDe("naoop", "Receitas não operacionais", LINHAS.receitasNaoOperacionais, dre, ant, "+", true),
    linhaDe("invest", "Investimentos e financiamentos", LINHAS.investimentos, dre, ant, "−", false),
    total("resultado", "Resultado líquido", dre.resultadoLiquido, ant.resultadoLiquido),
  ];

  const alternar = (id: string) =>
    setAbertos((a) => {
      const n = new Set(a);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const linhaTr = (l: LinhaTabela, nivel: number): React.ReactNode => {
    const temFilhos = (l.filhos?.length ?? 0) > 0;
    const aberto = abertos.has(l.id);
    const av = dre.receitaBruta > 0 ? l.valor / dre.receitaBruta : null;
    const final = l.id === "resultado";
    return (
      <Fragment key={l.id}>
        <tr
          className={cn(
            l.total && "bg-muted/50 font-semibold",
            final && (l.valor >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"),
          )}
        >
          <td className="py-2.5 pr-3" style={{ paddingLeft: `${1.25 + nivel * 1.25}rem` }}>
            {temFilhos ? (
              <button
                type="button"
                onClick={() => alternar(l.id)}
                aria-expanded={aberto}
                className="flex items-center gap-1.5 text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", aberto && "rotate-90")} />
                {l.sinal && l.sinal !== "=" && <span className="w-3 text-muted-foreground">{l.sinal}</span>}
                <span className={nivel === 0 ? "font-medium" : undefined}>{l.rotulo}</span>
              </button>
            ) : (
              <span className={cn("flex items-center gap-1.5", nivel > 0 && "text-muted-foreground")}>
                {nivel === 0 && <span className="w-4" />}
                {l.sinal && <span className="w-3 text-muted-foreground">{l.sinal}</span>}
                {l.rotulo}
              </span>
            )}
          </td>
          <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{formatarMoeda(l.valor)}</td>
          <td className="hidden px-3 py-2.5 text-right text-muted-foreground tabular-nums sm:table-cell">{pct(av)}</td>
          <td className="hidden px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground tabular-nums md:table-cell">
            {formatarMoeda(l.anterior)}
          </td>
          <td className="hidden py-2.5 pr-5 pl-3 text-right md:table-cell">
            <Variacao atual={l.valor} anterior={l.anterior} melhorMaior={l.melhorMaior} />
          </td>
        </tr>
        {aberto && l.filhos?.map((f) => linhaTr(f, nivel + 1))}
      </Fragment>
    );
  };

  return (
    <section className="flex flex-col rounded-2xl border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ChartNoAxesColumn className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">Demonstrativo do resultado</h2>
            <p className="text-sm text-muted-foreground">Clique numa linha para ver as categorias dela.</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() =>
            setAbertos((a) => {
              if (a.size) return new Set();
              // Abre também os níveis de dentro (ex.: Despesas fixas → Folha de pagamento).
              const ids = new Set<string>();
              const juntar = (ls: LinhaTabela[]) =>
                ls.forEach((l) => {
                  if (l.filhos?.length) {
                    ids.add(l.id);
                    juntar(l.filhos);
                  }
                });
              juntar(linhas);
              return ids;
            })
          }
        >
          {abertos.size ? "Recolher tudo" : "Abrir tudo"}
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y text-left text-xs text-muted-foreground">
              <th className="py-2.5 pr-3 pl-5 font-medium">Descrição</th>
              <th className="px-3 py-2.5 text-right font-medium">Período</th>
              <th className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">% receita</th>
              <th className="hidden px-3 py-2.5 text-right font-medium md:table-cell">Anterior</th>
              <th className="hidden py-2.5 pr-5 pl-3 text-right font-medium md:table-cell">Variação</th>
            </tr>
          </thead>
          <tbody className="divide-y">{linhas.map((l) => linhaTr(l, 0))}</tbody>
        </table>
      </div>
      <p className="flex items-start gap-2 border-t px-5 py-4 text-xs text-muted-foreground sm:px-6">
        <TrendingUp className="mt-0.5 size-3.5 shrink-0" />
        Porcentagens sobre a receita bruta. Investimentos, compra de equipamentos e financiamentos ficam fora do
        resultado operacional.
      </p>
    </section>
  );
}
