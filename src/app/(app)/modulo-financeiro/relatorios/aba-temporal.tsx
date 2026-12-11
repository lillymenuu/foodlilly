"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Hourglass,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import { cn } from "cn";

import { ANIMACAO, Caixa, EIXO, GRADE } from "@/components/graficos-base";
import { ChartContainer } from "@/components/ui/chart";
import { formatarMoeda } from "@/lib/numero-br";

import { Bloco, CORES_FLUXO, Legenda, SeloVariacao, moedaCurta } from "../_comum/pecas";
import { dataBr } from "../_comum/periodo";
import { ehEntrada } from "../gastos-recebimentos/tipos";
import {
  pistaDeCaixa,
  porDiaDaSemana,
  ritmo,
  saldoDiario,
  serie,
  somarDias,
} from "./calculo";
import { Kpi } from "./pecas";
import type { Contexto } from "./tela-relatorios";

const COR_SALDO = "var(--chart-1)";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export function AbaTemporal({ ctx }: { ctx: Contexto }) {
  const { periodo, anterior, hoje } = ctx.filtros;
  const r = ritmo(ctx.lancs, ctx.anteriores, periodo.inicio, periodo.fim, anterior, hoje);
  const pista = pistaDeCaixa(ctx.saldo.atual, r.queimaLiquida, hoje);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi
          icone={TrendingUp}
          rotulo="Entradas por dia"
          valor={r.entradaDia}
          selo={r.variacaoEntrada !== null && <SeloVariacao fracao={r.variacaoEntrada} bom={r.variacaoEntrada > 0} />}
          rodape={`Média de ${r.dias} ${r.dias === 1 ? "dia" : "dias"} do período`}
        />
        <Kpi
          icone={TrendingDown}
          rotulo="Saídas por dia"
          valor={r.saidaDia}
          selo={r.variacaoSaida !== null && <SeloVariacao fracao={r.variacaoSaida} bom={r.variacaoSaida < 0} />}
          rodape="Comparado à média do período anterior"
        />
        <Kpi
          icone={Zap}
          rotulo="Ritmo do caixa"
          texto={r.velocidade.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
          rodape={`Lançamentos por dia com movimento (${r.diasAtivos} ${r.diasAtivos === 1 ? "dia" : "dias"})`}
        />
        <Kpi
          icone={Wallet}
          rotulo="Saldo atual"
          valor={ctx.saldo.atual}
          tom={ctx.saldo.atual < 0 ? "negativo" : undefined}
          rodape="Tudo o que já foi pago e recebido"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <GraficoSaldo ctx={ctx} />
        <Calendario ctx={ctx} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <DiasDaSemana ctx={ctx} />
        <RitmoDeGastos ctx={ctx} media={r.saidaDia} />
      </div>

      <PistaDeCaixa saldo={ctx.saldo.atual} queima={r.queimaLiquida} pista={pista} hoje={hoje} />
    </>
  );
}

function GraficoSaldo({ ctx }: { ctx: Contexto }) {
  const { periodo, hoje } = ctx.filtros;
  const ignorar = useMemo(() => new Set(ctx.saldo.ignorar), [ctx.saldo.ignorar]);
  const pontos = useMemo(
    () =>
      saldoDiario(
        ctx.todos.filter((l) => !ignorar.has(l.id)),
        ctx.saldo.inicio,
        ctx.saldo.aberturas,
        periodo.inicio,
        periodo.fim,
        hoje,
      ),
    [ctx.todos, ignorar, ctx.saldo, periodo, hoje],
  );
  const temProjecao = pontos.some((p) => p.data >= hoje && p.projetado !== null);
  const final = pontos.at(-1);

  return (
    <Bloco
      titulo="Evolução do saldo"
      subtitulo={temProjecao ? "Realizado até hoje e projetado com o que está a pagar e a receber" : "Saldo das contas dia a dia"}
      acoes={
        <Legenda
          itens={[
            { cor: COR_SALDO, rotulo: "Realizado" },
            ...(temProjecao ? [{ cor: COR_SALDO, rotulo: "Projetado", tracejado: true }] : []),
          ]}
        />
      }
    >
      <ChartContainer config={{ realizado: { label: "Realizado", color: COR_SALDO } }} className="aspect-auto h-64 w-full">
        <LineChart data={pontos} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="rotulo" {...EIXO} minTickGap={16} />
          <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
          <ReferenceLine y={0} stroke="var(--destructive)" strokeOpacity={0.5} />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof pontos)[number] | undefined;
              if (!active || !d) return null;
              return (
                <Caixa
                  titulo={dataBr(d.data)}
                  linhas={[
                    ...(d.realizado !== null ? [{ cor: COR_SALDO, rotulo: "Realizado", valor: formatarMoeda(d.realizado) }] : []),
                    ...(d.projetado !== null && d.data >= hoje ? [{ rotulo: "Projetado", valor: formatarMoeda(d.projetado) }] : []),
                  ]}
                />
              );
            }}
          />
          <Line type="linear" dataKey="realizado" stroke={COR_SALDO} strokeWidth={2} dot={false} connectNulls={false} {...ANIMACAO} />
          <Line
            type="linear"
            dataKey="projetado"
            stroke={COR_SALDO}
            strokeWidth={2}
            strokeDasharray="6 4"
            dot={false}
            {...ANIMACAO}
          />
        </LineChart>
      </ChartContainer>
      {final && (
        <p className="text-xs text-muted-foreground">
          Fim do período ({dataBr(final.data)}):{" "}
          <strong className={cn("text-foreground", (final.projetado ?? final.realizado ?? 0) < 0 && "text-destructive")}>
            {formatarMoeda(final.projetado ?? final.realizado ?? 0)}
          </strong>
          {temProjecao ? " previstos" : ""}
        </p>
      )}
    </Bloco>
  );
}

/** Calendário do período: cada dia com as barrinhas de entrada e saída; clicar mostra os lançamentos. */
function Calendario({ ctx }: { ctx: Contexto }) {
  const { periodo, hoje } = ctx.filtros;
  const meses = useMemo(() => {
    const lista: string[] = [];
    for (let m = periodo.inicio.slice(0, 7); m <= periodo.fim.slice(0, 7); ) {
      lista.push(m);
      const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1));
      m = d.toISOString().slice(0, 7);
    }
    return lista;
  }, [periodo]);
  const inicial = meses.includes(hoje.slice(0, 7)) ? meses.indexOf(hoje.slice(0, 7)) : meses.length - 1;
  const [mesI, setMesI] = useState(inicial);
  const [dia, setDia] = useState<string | null>(null);
  const mes = meses[Math.min(mesI, meses.length - 1)];

  const porDia = useMemo(() => {
    const mapa = new Map<string, { entradas: number; saidas: number; itens: typeof ctx.lancs }>();
    for (const l of ctx.lancs) {
      const d = mapa.get(l.data) ?? { entradas: 0, saidas: 0, itens: [] };
      if (ehEntrada(l.grupo)) d.entradas += l.valor;
      else d.saidas += l.valor;
      d.itens.push(l);
      mapa.set(l.data, d);
    }
    return mapa;
  }, [ctx]);
  const maior = Math.max(...[...porDia.values()].map((d) => Math.max(d.entradas, d.saidas)), 1);

  const primeiro = `${mes}-01`;
  const deslocamento = new Date(`${primeiro}T00:00:00Z`).getUTCDay();
  const diasNoMes = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
  const celulas = [
    ...Array.from({ length: deslocamento }, () => null),
    ...Array.from({ length: diasNoMes }, (_, i) => somarDias(primeiro, i)),
  ];
  const escolhido = dia ? porDia.get(dia) : undefined;

  return (
    <Bloco
      titulo="Dia a dia"
      subtitulo="Toque num dia para ver os lançamentos"
      icone={CalendarDays}
      acoes={
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Mês anterior"
            disabled={mesI === 0}
            onClick={() => setMesI((i) => i - 1)}
            className="flex size-8 items-center justify-center rounded-full hover:bg-muted disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-32 text-center text-sm font-semibold">
            {MESES[+mes.slice(5, 7) - 1]} {mes.slice(0, 4)}
          </span>
          <button
            type="button"
            aria-label="Próximo mês"
            disabled={mesI >= meses.length - 1}
            onClick={() => setMesI((i) => i + 1)}
            className="flex size-8 items-center justify-center rounded-full hover:bg-muted disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      }
    >
      <Legenda
        itens={[
          { cor: CORES_FLUXO.entradas, rotulo: "Entradas" },
          { cor: CORES_FLUXO.saidas, rotulo: "Saídas" },
        ]}
      />
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <span key={d} className="pb-1 text-xs font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {celulas.map((d, i) => {
          if (!d) return <span key={`v${i}`} />;
          const info = porDia.get(d);
          const fora = d < periodo.inicio || d > periodo.fim;
          return (
            <button
              key={d}
              type="button"
              disabled={fora || !info}
              onClick={() => setDia(dia === d ? null : d)}
              aria-pressed={dia === d}
              aria-label={`${dataBr(d)}${info ? `: entradas ${formatarMoeda(info.entradas)}, saídas ${formatarMoeda(info.saidas)}` : ": sem lançamentos"}`}
              className={cn(
                "flex h-14 flex-col items-center justify-between rounded-lg px-1 pt-1 pb-1.5 text-xs transition-colors",
                info ? "bg-muted/60 hover:bg-muted" : "text-muted-foreground/70",
                dia === d && "ring-2 ring-primary",
                d === hoje && "font-bold text-primary",
                fora && "opacity-30",
              )}
            >
              {+d.slice(8, 10)}
              {info && (
                <span className="flex h-6 items-end gap-0.5" aria-hidden>
                  <span className="w-1.5 rounded-sm" style={{ height: `${Math.max((info.entradas / maior) * 100, info.entradas ? 12 : 0)}%`, background: CORES_FLUXO.entradas }} />
                  <span className="w-1.5 rounded-sm" style={{ height: `${Math.max((info.saidas / maior) * 100, info.saidas ? 12 : 0)}%`, background: CORES_FLUXO.saidas }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {dia && escolhido && (
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="mb-2 flex justify-between text-sm font-semibold">
            {dataBr(dia)}
            <span className="tabular-nums">{formatarMoeda(escolhido.entradas - escolhido.saidas)}</span>
          </p>
          <ul className="flex flex-col divide-y text-sm">
            {escolhido.itens.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate">
                  {l.descricao || l.subcategoria}
                  <span className="text-xs text-muted-foreground">
                    {l.descricao && l.descricao !== l.subcategoria ? ` · ${l.subcategoria}` : ""}
                    {l.pago ? "" : " · a pagar"}
                  </span>
                </span>
                <span className={cn("shrink-0 font-medium tabular-nums", ehEntrada(l.grupo) && "text-success")}>
                  {ehEntrada(l.grupo) ? "+ " : "− "}
                  {formatarMoeda(l.valor)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Bloco>
  );
}

function DiasDaSemana({ ctx }: { ctx: Contexto }) {
  const { inicio, fim } = ctx.filtros.periodo;
  const dados = porDiaDaSemana(ctx.lancs, inicio, fim);
  const melhor = [...dados].sort((a, b) => b.entradas - a.entradas)[0];
  return (
    <Bloco
      titulo="Dias da semana"
      subtitulo="Média de entradas e saídas em cada dia"
      acoes={
        <Legenda
          itens={[
            { cor: CORES_FLUXO.entradas, rotulo: "Entradas" },
            { cor: CORES_FLUXO.saidas, rotulo: "Saídas" },
          ]}
        />
      }
    >
      <ChartContainer config={{ entradas: { label: "Entradas", color: CORES_FLUXO.entradas } }} className="aspect-auto h-60 w-full">
        <BarChart data={dados} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="nome" {...EIXO} />
          <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
          <Tooltip
            cursor={{ fill: "var(--muted)", radius: 6 }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
              if (!active || !d) return null;
              return (
                <Caixa
                  titulo={`${d.nome} (média)`}
                  linhas={[
                    { cor: CORES_FLUXO.entradas, rotulo: "Entradas", valor: formatarMoeda(d.entradas) },
                    { cor: CORES_FLUXO.saidas, rotulo: "Saídas", valor: formatarMoeda(d.saidas) },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="entradas" fill={CORES_FLUXO.entradas} radius={[4, 4, 0, 0]} maxBarSize={22} {...ANIMACAO} />
          <Bar dataKey="saidas" fill={CORES_FLUXO.saidas} radius={[4, 4, 0, 0]} maxBarSize={22} {...ANIMACAO} />
        </BarChart>
      </ChartContainer>
      {melhor && melhor.entradas > 0 && (
        <p className="text-xs text-muted-foreground">
          {melhor.nome === "Sáb" || melhor.nome === "Dom" ? "O" : "A"} <strong className="text-foreground">{NOME_LONGO[melhor.nome]}</strong> é o dia que mais entra dinheiro, em média {formatarMoeda(melhor.entradas)}.
        </p>
      )}
    </Bloco>
  );
}

const NOME_LONGO: Record<string, string> = {
  Dom: "domingo",
  Seg: "segunda-feira",
  Ter: "terça-feira",
  Qua: "quarta-feira",
  Qui: "quinta-feira",
  Sex: "sexta-feira",
  Sáb: "sábado",
};

function RitmoDeGastos({ ctx, media }: { ctx: Contexto; media: number }) {
  const { inicio, fim } = ctx.filtros.periodo;
  const dados = serie(ctx.lancs, inicio, fim, "dia");
  return (
    <Bloco
      titulo="Ritmo de gastos"
      subtitulo={`Saídas de cada dia · média de ${formatarMoeda(media)} por dia`}
      icone={Flame}
      acoes={
        <Legenda
          itens={[
            { cor: CORES_FLUXO.saidas, rotulo: "Saídas do dia" },
            { cor: "var(--foreground)", rotulo: "Média", tracejado: true },
          ]}
        />
      }
    >
      <ChartContainer config={{ saidas: { label: "Saídas", color: CORES_FLUXO.saidas } }} className="aspect-auto h-60 w-full">
        <BarChart data={dados} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="rotulo" {...EIXO} minTickGap={16} />
          <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
          <ReferenceLine y={media} stroke="var(--foreground)" strokeDasharray="5 4" strokeOpacity={0.6} />
          <Tooltip
            cursor={{ fill: "var(--muted)", radius: 6 }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
              if (!active || !d) return null;
              return <Caixa titulo={d.titulo} linhas={[{ cor: CORES_FLUXO.saidas, rotulo: "Saídas", valor: formatarMoeda(d.saidas) }]} />;
            }}
          />
          <Bar dataKey="saidas" fill={CORES_FLUXO.saidas} radius={[3, 3, 0, 0]} maxBarSize={14} {...ANIMACAO} />
        </BarChart>
      </ChartContainer>
    </Bloco>
  );
}

function PistaDeCaixa({
  saldo,
  queima,
  pista,
  hoje,
}: {
  saldo: number;
  queima: number;
  pista: { dias: number | null; esgota: string | null };
  hoje: string;
}) {
  // Mostra até um pouco depois de o saldo acabar (de 30 a 90 dias).
  const horizonte = Math.min(90, Math.max(30, Math.ceil(((pista.dias ?? 90) * 1.5) / 5) * 5));
  const passo = horizonte > 45 ? 5 : 1;
  const dados = Array.from({ length: horizonte / passo + 1 }, (_, i) => {
    const d = somarDias(hoje, i * passo);
    return { rotulo: `${d.slice(8, 10)}/${d.slice(5, 7)}`, saldo: Math.round((saldo - Math.max(queima, 0) * i * passo) * 100) / 100 };
  });
  const situacao =
    pista.dias === null
      ? { rotulo: "Sem queima", classe: "bg-success/10 text-success" }
      : pista.dias >= 90
        ? { rotulo: "Confortável", classe: "bg-success/10 text-success" }
        : pista.dias >= 30
          ? { rotulo: "Atenção", classe: "bg-highlight-soft text-highlight-foreground" }
          : { rotulo: "Crítico", classe: "bg-destructive/10 text-destructive" };

  return (
    <Bloco
      titulo="Por quanto tempo o saldo dura"
      subtitulo="Se as saídas continuarem passando as entradas no ritmo atual"
      icone={Hourglass}
      acoes={<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", situacao.classe)}>{situacao.rotulo}</span>}
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Saldo dura", pista.dias === null ? "Sem prazo" : `${pista.dias.toLocaleString("pt-BR")} dias`],
          ["Acaba em", pista.esgota ? dataBr(pista.esgota) : "–"],
          ["Saldo atual", formatarMoeda(saldo)],
          ["Queima por dia", queima > 0 ? formatarMoeda(queima) : "R$ 0,00"],
        ].map(([r, v]) => (
          <div key={r} className="rounded-xl bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">{r}</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      {pista.dias === null ? (
        <p className="text-sm text-muted-foreground">
          No período, as entradas cobriram as saídas: o saldo não está diminuindo.
        </p>
      ) : (
        <ChartContainer config={{ saldo: { label: "Saldo", color: COR_SALDO } }} className="aspect-auto h-52 w-full">
          <LineChart data={dados} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
            <CartesianGrid {...GRADE} />
            <XAxis dataKey="rotulo" {...EIXO} minTickGap={16} />
            <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
            <ReferenceLine y={0} stroke="var(--destructive)" strokeOpacity={0.6} />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
                if (!active || !d) return null;
                return <Caixa titulo={d.rotulo} linhas={[{ cor: COR_SALDO, rotulo: "Saldo previsto", valor: formatarMoeda(d.saldo) }]} />;
              }}
            />
            <Line type="linear" dataKey="saldo" stroke={COR_SALDO} strokeWidth={2} strokeDasharray="6 4" dot={false} {...ANIMACAO} />
          </LineChart>
        </ChartContainer>
      )}
    </Bloco>
  );
}
