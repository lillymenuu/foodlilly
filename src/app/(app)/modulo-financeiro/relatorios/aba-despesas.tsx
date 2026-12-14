"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronDown, CircleAlert, Info, ListChecks, OctagonAlert, TriangleAlert } from "lucide-react";
import { cn } from "cn";

import { ANIMACAO, Caixa, EIXO, GRADE } from "@/components/graficos-base";
import { ChartContainer } from "@/components/ui/chart";
import { formatarMoeda } from "@/lib/numero-br";

import { Bloco, CORES_FLUXO, Legenda, Variacao, moedaCurta } from "../_comum/pecas";
import { dataBr } from "../_comum/periodo";
import { GRUPOS } from "../contas/catalogo-categorias";
import { montarDre } from "../dre/calculo";
import { ehEntrada } from "../gastos-recebimentos/tipos";
import { agrupamentoPara, alertas, porSubcategoria, saldoDiario, serie, type Alerta } from "./calculo";
import type { Contexto } from "./tela-relatorios";

const TOM: Record<Alerta["tom"], { icone: typeof Info; classe: string; rotulo: string }> = {
  perigo: { icone: OctagonAlert, classe: "bg-destructive/10 text-destructive", rotulo: "Urgente" },
  atencao: { icone: TriangleAlert, classe: "bg-highlight-soft text-highlight-foreground", rotulo: "Atenção" },
  info: { icone: Info, classe: "bg-primary-soft text-primary", rotulo: "Aviso" },
};

export function AbaDespesas({ ctx }: { ctx: Contexto }) {
  const { periodo, hoje } = ctx.filtros;
  const lista = useMemo(() => {
    const ignorar = new Set(ctx.saldo.ignorar);
    const saldo = saldoDiario(
      ctx.todos.filter((l) => !ignorar.has(l.id)),
      ctx.saldo.inicio,
      ctx.saldo.aberturas,
      periodo.inicio,
      periodo.fim,
      hoje,
    );
    return alertas({
      todos: ctx.todos,
      doRegime: ctx.lancs,
      anteriores: ctx.anteriores,
      saldoProjetado: saldo,
      hoje,
      cmvPct: montarDre(ctx.lancs).pct.cmv,
    });
  }, [ctx, periodo, hoje]);

  return (
    <>
      <Bloco titulo="Alertas" subtitulo="O que pede atenção agora" icone={CircleAlert}>
        {lista.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl bg-success/10 px-4 py-3 text-sm text-success">
            <ListChecks className="size-4 shrink-0" />
            Nada fora do normal no período: sem contas vencidas, saldo positivo e gastos sob controle.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {lista.map((a) => {
              const t = TOM[a.tom];
              const Icone = t.icone;
              return (
                <li key={a.titulo} className="flex gap-3 rounded-xl border p-3.5">
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", t.classe)}>
                    <Icone className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {a.titulo}
                      <span className="sr-only"> ({t.rotulo})</span>
                    </p>
                    <p className="text-sm text-muted-foreground">{a.texto}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Bloco>

      <div className="grid gap-6 xl:grid-cols-2">
        <EvolucaoDespesas ctx={ctx} />
        <EntradasSaidas ctx={ctx} />
      </div>

      <CategoriasComparadas ctx={ctx} />
      <DetalheDiario ctx={ctx} />
    </>
  );
}

function EvolucaoDespesas({ ctx }: { ctx: Contexto }) {
  const { inicio, fim } = ctx.filtros.periodo;
  const por = agrupamentoPara(inicio, fim);
  const dados = serie(ctx.lancs, inicio, fim, por);
  const cor = CORES_FLUXO.saidas;
  return (
    <Bloco
      titulo="Evolução das despesas"
      subtitulo={`Saídas por ${por === "dia" ? "dia" : por === "semana" ? "semana" : "mês"}`}
      acoes={<Legenda itens={[{ cor, rotulo: "Saídas" }]} />}
    >
      <ChartContainer config={{ saidas: { label: "Saídas", color: cor } }} className="aspect-auto h-60 w-full">
        <AreaChart data={dados} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="degrade-saidas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cor} stopOpacity={0.35} />
              <stop offset="100%" stopColor={cor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="rotulo" {...EIXO} minTickGap={16} />
          <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
              if (!active || !d) return null;
              return <Caixa titulo={d.titulo} linhas={[{ cor, rotulo: "Saídas", valor: formatarMoeda(d.saidas) }]} />;
            }}
          />
          <Area type="linear" dataKey="saidas" stroke={cor} strokeWidth={2} fill="url(#degrade-saidas)" {...ANIMACAO} />
        </AreaChart>
      </ChartContainer>
    </Bloco>
  );
}

function EntradasSaidas({ ctx }: { ctx: Contexto }) {
  const { inicio, fim } = ctx.filtros.periodo;
  const por = agrupamentoPara(inicio, fim);
  const dados = serie(ctx.lancs, inicio, fim, por).map((p) => ({ ...p, resultado: Math.round((p.entradas - p.saidas) * 100) / 100 }));
  return (
    <Bloco
      titulo="Entradas × saídas"
      subtitulo="Quanto sobrou ou faltou em cada intervalo"
      acoes={
        <Legenda
          itens={[
            { cor: "var(--success)", rotulo: "Sobrou" },
            { cor: "var(--destructive)", rotulo: "Faltou" },
          ]}
        />
      }
    >
      <ChartContainer config={{ resultado: { label: "Resultado", color: "var(--success)" } }} className="aspect-auto h-60 w-full">
        <BarChart data={dados} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="rotulo" {...EIXO} minTickGap={16} />
          <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
          <Tooltip
            cursor={{ fill: "var(--muted)", radius: 6 }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
              if (!active || !d) return null;
              return (
                <Caixa
                  titulo={d.titulo}
                  linhas={[
                    { cor: CORES_FLUXO.entradas, rotulo: "Entradas", valor: formatarMoeda(d.entradas) },
                    { cor: CORES_FLUXO.saidas, rotulo: "Saídas", valor: formatarMoeda(d.saidas) },
                    { rotulo: d.resultado >= 0 ? "Sobrou" : "Faltou", valor: formatarMoeda(Math.abs(d.resultado)) },
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey="resultado"
            radius={4}
            maxBarSize={22}
            shape={(props: { x?: number; y?: number; width?: number; height?: number; payload?: { resultado: number } }) => {
              const { x = 0, y = 0, width = 0, height = 0, payload } = props;
              const h = Math.abs(height);
              const topo = height < 0 ? y + height : y;
              return (
                <rect
                  x={x}
                  y={topo}
                  width={width}
                  height={h}
                  rx={Math.min(4, h / 2)}
                  fill={(payload?.resultado ?? 0) >= 0 ? "var(--success)" : "var(--destructive)"}
                />
              );
            }}
            {...ANIMACAO}
          />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
        </BarChart>
      </ChartContainer>
    </Bloco>
  );
}

function CategoriasComparadas({ ctx }: { ctx: Contexto }) {
  const itens = porSubcategoria(ctx.lancs, ctx.anteriores, false);
  const total = itens.reduce((s, i) => s + i.total, 0);
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? itens : itens.slice(0, 8);
  return (
    <Bloco titulo="Despesas por categoria" subtitulo="Comparadas ao período anterior">
      {itens.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma despesa no período.</p>
      ) : (
        <>
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 pb-2 font-medium sm:px-6">Categoria</th>
                  <th className="pb-2 text-right font-medium">Período</th>
                  <th className="pb-2 text-right font-medium">Anterior</th>
                  <th className="pb-2 text-right font-medium">Variação</th>
                  <th className="px-5 pb-2 text-right font-medium sm:px-6">% dos gastos</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visiveis.map((i) => (
                  <tr key={`${i.principal}-${i.nome}`}>
                    <td className="px-5 py-2.5 sm:px-6">
                      <p className="font-medium">{i.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {GRUPOS[i.grupo].rotulo} · {i.principal}
                      </p>
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{formatarMoeda(i.total)}</td>
                    <td className="py-2.5 text-right text-muted-foreground tabular-nums">{i.anterior ? formatarMoeda(i.anterior) : "–"}</td>
                    <td className="py-2.5 text-right">
                      {i.anterior ? <Variacao atual={i.total} anterior={i.anterior} melhorMaior={false} /> : <span className="text-xs text-muted-foreground">novo</span>}
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums sm:px-6">
                      {total > 0 ? `${((i.total / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {itens.length > 8 && (
            <button type="button" onClick={() => setTodas((t) => !t)} className="self-center text-sm font-medium text-primary hover:underline">
              {todas ? "Mostrar menos" : `Ver todas (${itens.length})`}
            </button>
          )}
        </>
      )}
    </Bloco>
  );
}

function DetalheDiario({ ctx }: { ctx: Contexto }) {
  const dias = useMemo(() => {
    const mapa = new Map<string, typeof ctx.lancs>();
    for (const l of ctx.lancs) mapa.set(l.data, [...(mapa.get(l.data) ?? []), l]);
    return [...mapa]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([data, itens]) => {
        const entradas = itens.filter((l) => ehEntrada(l.grupo)).reduce((s, l) => s + l.valor, 0);
        const saidas = itens.filter((l) => !ehEntrada(l.grupo)).reduce((s, l) => s + l.valor, 0);
        return { data, itens: [...itens].sort((a, b) => b.valor - a.valor), entradas, saidas };
      });
  }, [ctx]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [limite, setLimite] = useState(15);

  return (
    <Bloco titulo="Detalhamento diário" subtitulo="Toque num dia para ver o que entrou e saiu">
      {dias.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhum lançamento no período.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {dias.slice(0, limite).map((d) => {
            const abre = aberto === d.data;
            const res = d.entradas - d.saidas;
            return (
              <li key={d.data}>
                <button
                  type="button"
                  aria-expanded={abre}
                  onClick={() => setAberto(abre ? null : d.data)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/50"
                >
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", abre && "rotate-180")} />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{dataBr(d.data)}</span>
                    <span className="text-xs text-muted-foreground">
                      {" "}
                      · {d.itens.length} {d.itens.length === 1 ? "lançamento" : "lançamentos"}
                    </span>
                  </span>
                  <span className="hidden gap-4 tabular-nums sm:flex">
                    <span className="text-success">+ {formatarMoeda(d.entradas)}</span>
                    <span>− {formatarMoeda(d.saidas)}</span>
                  </span>
                  <span className={cn("w-28 text-right font-semibold tabular-nums", res < 0 && "text-destructive")}>{formatarMoeda(res)}</span>
                </button>
                {abre && (
                  <ul className="flex flex-col gap-1.5 bg-muted/40 px-4 py-3 text-sm">
                    {d.itens.map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate">
                          {l.descricao || l.subcategoria}
                          <span className="text-xs text-muted-foreground">
                            {" "}
                            {l.descricao && l.descricao !== l.subcategoria ? `· ${l.subcategoria}` : ""}
                            {l.pessoa ? ` · ${l.pessoa}` : ""}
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
                )}
              </li>
            );
          })}
        </ul>
      )}
      {dias.length > limite && (
        <button type="button" onClick={() => setLimite((n) => n + 15)} className="self-center text-sm font-medium text-primary hover:underline">
          Ver mais dias
        </button>
      )}
    </Bloco>
  );
}
