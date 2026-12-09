"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";

import { ChartContainer } from "@/components/ui/chart";

import type { Indicadores } from "../indicadores";

/** Eixos discretos (texto cinza, sem linhas) e grade só na horizontal, como no TailAdmin. */
const EIXO = {
  tickLine: false,
  axisLine: false,
  fontSize: 12,
  tick: { fill: "var(--muted-foreground)" },
} as const;
const GRADE = { vertical: false, stroke: "var(--border)" } as const;

const ANIMACAO = {
  animationDuration: 800,
  animationEasing: "ease-out" as const,
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-12-09" -> "09/12". */
const diaMes = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
/** "2026-12" -> "dez/26". */
const mesAno = (m: string) => `${MESES[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;

const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

function Caixa({
  titulo,
  linhas,
}: {
  titulo: string;
  linhas: { cor?: string; rotulo: string; valor: string }[];
}) {
  return (
    <div className="min-w-40 rounded-lg bg-card px-3 py-2 text-xs shadow-lg ring-1 ring-foreground/10">
      <p className="mb-1 font-semibold">{titulo}</p>
      {linhas.map((l) => (
        <p key={l.rotulo} className="flex items-center gap-2">
          {l.cor && (
            <span className="size-2.5 rounded-sm" style={{ background: l.cor }} />
          )}
          <span className="text-muted-foreground">{l.rotulo}</span>
          <span className="ml-auto font-semibold tabular-nums">{l.valor}</span>
        </p>
      ))}
    </div>
  );
}

/** Abas pequenas no canto do card (como "Dia | Semana"). */
function Abas<T extends string>({
  opcoes,
  valor,
  onValor,
  rotulo,
}: {
  opcoes: Record<T, string>;
  valor: T;
  onValor: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex gap-0.5 rounded-lg bg-muted p-0.5">
      {(Object.keys(opcoes) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={valor === k}
          onClick={() => onValor(k)}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            valor === k
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {opcoes[k]}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Cadastros (barras)

export function GraficoCadastros({
  porDia,
  porSemana,
}: Pick<Indicadores, "porDia" | "porSemana">) {
  const [modo, setModo] = useState<"dia" | "semana">("dia");
  const dados =
    modo === "dia"
      ? porDia.map((d) => ({ ...d, rotulo: diaMes(d.chave), titulo: diaMes(d.chave) }))
      : porSemana.map((d) => ({
          ...d,
          rotulo: diaMes(d.chave),
          titulo: `${diaMes(d.chave)} a ${diaMes(d.fim)}`,
        }));
  const total = dados.reduce((s, d) => s + d.cadastros, 0);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Novos cadastros</h2>
          <p className="text-sm text-muted-foreground">
            {plural(total, "cadastro", "cadastros")}{" "}
            {modo === "dia" ? "nos últimos 30 dias" : "nas últimas 12 semanas"}
          </p>
        </div>
        <Abas
          rotulo="Agrupar cadastros por"
          opcoes={{ dia: "Por dia", semana: "Por semana" }}
          valor={modo}
          onValor={setModo}
        />
      </div>
      <ChartContainer
        config={{ cadastros: { label: "Cadastros", color: "var(--chart-1)" } }}
        className="aspect-auto h-64 w-full"
      >
        <BarChart data={dados} margin={{ top: 22, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="grad-barra" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" />
              <stop offset="100%" stopColor="var(--chart-1)" />
            </linearGradient>
          </defs>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="rotulo" {...EIXO} interval="preserveStartEnd" minTickGap={16} />
          <YAxis allowDecimals={false} {...EIXO} />
          <Tooltip
            cursor={{ fill: "var(--muted)", radius: 6 }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
              if (!active || !d) return null;
              return (
                <Caixa
                  titulo={d.titulo}
                  linhas={[
                    {
                      cor: "var(--chart-1)",
                      rotulo: "Cadastros",
                      valor: d.cadastros.toLocaleString("pt-BR"),
                    },
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey="cadastros"
            fill="url(#grad-barra)"
            radius={modo === "dia" ? 6 : 10}
            maxBarSize={modo === "dia" ? 14 : 28}
            activeBar={{ fillOpacity: 0.85 }}
            {...ANIMACAO}
          >
            {/* Valor em cima de cada barra só por semana (12 barras); por dia (30) poluiria. */}
            {modo === "semana" && (
              <LabelList
                dataKey="cadastros"
                position="top"
                offset={8}
                fontSize={12}
                fill="var(--muted-foreground)"
              />
            )}
          </Bar>
        </BarChart>
      </ChartContainer>
    </section>
  );
}

// ------------------------------------------------------------------ Evolução (áreas)

/** Azul e azul-claro do TailAdmin (par validado para daltonismo). */
const CORES_EVOLUCAO = { clientes: "var(--chart-1)", assinantes: "var(--chart-2)" };

export function GraficoEvolucao({ evolucao }: Pick<Indicadores, "evolucao">) {
  const dados = evolucao.map((e) => ({ ...e, rotulo: mesAno(e.mes) }));
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Evolução</h2>
          <p className="text-sm text-muted-foreground">
            Total de clientes e assinantes no fim de cada mês
          </p>
        </div>
        <ul className="flex gap-4 text-sm text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: CORES_EVOLUCAO.clientes }} />
            Clientes cadastrados
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: CORES_EVOLUCAO.assinantes }} />
            Assinantes
          </li>
        </ul>
      </div>
      <ChartContainer
        config={{
          clientes: { label: "Clientes", color: CORES_EVOLUCAO.clientes },
          assinantes: { label: "Assinantes", color: CORES_EVOLUCAO.assinantes },
        }}
        className="aspect-auto h-72 w-full"
      >
        <AreaChart data={dados} margin={{ top: 12, right: 28, left: -20, bottom: 0 }}>
          <defs>
            {(["clientes", "assinantes"] as const).map((k) => (
              <linearGradient key={k} id={`grad-${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CORES_EVOLUCAO[k]} stopOpacity={0.45} />
                <stop offset="100%" stopColor={CORES_EVOLUCAO[k]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid {...GRADE} />
          <XAxis dataKey="rotulo" {...EIXO} minTickGap={12} />
          <YAxis allowDecimals={false} {...EIXO} />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
              if (!active || !d) return null;
              return (
                <Caixa
                  titulo={d.rotulo}
                  linhas={[
                    {
                      cor: CORES_EVOLUCAO.clientes,
                      rotulo: "Clientes",
                      valor: d.clientes.toLocaleString("pt-BR"),
                    },
                    {
                      cor: CORES_EVOLUCAO.assinantes,
                      rotulo: "Assinantes",
                      valor: d.assinantes.toLocaleString("pt-BR"),
                    },
                  ]}
                />
              );
            }}
          />
          {(["clientes", "assinantes"] as const).map((k) => (
            <Area
              key={k}
              type="linear"
              dataKey={k}
              stroke={CORES_EVOLUCAO[k]}
              strokeWidth={2}
              fill={`url(#grad-${k})`}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
              {...ANIMACAO}
            >
              {/* Valor no fim de cada linha (o azul-claro tem pouco contraste sozinho). */}
              <LabelList
                dataKey={k}
                content={({ x, y, value, index }) =>
                  index === dados.length - 1 ? (
                    <text
                      x={Number(x) + 8}
                      y={Number(y) + 4}
                      fontSize={12}
                      fontWeight={600}
                      fill="var(--foreground)"
                    >
                      {Number(value).toLocaleString("pt-BR")}
                    </text>
                  ) : null
                }
              />
            </Area>
          ))}
        </AreaChart>
      </ChartContainer>
    </section>
  );
}

// ------------------------------------------------------------------ Conversão (radial)

export function CardConversao({
  conversao,
  emTeste,
}: {
  conversao: Indicadores["conversao"];
  emTeste: number;
}) {
  const pct = conversao.taxa === null ? 0 : Math.round(conversao.taxa * 100);
  return (
    <section className="flex flex-col rounded-2xl border bg-muted">
      <div className="flex flex-1 flex-col gap-2 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-border sm:p-6">
        <div>
          <h2 className="text-lg font-semibold">Conversão do teste</h2>
          <p className="text-sm text-muted-foreground">
            Clientes que assinaram depois dos 7 dias grátis
          </p>
        </div>
        <div className="relative mx-auto h-44 w-full max-w-64">
          <ChartContainer
            config={{ taxa: { label: "Conversão", color: "var(--chart-1)" } }}
            className="aspect-auto h-full w-full"
          >
            <RadialBarChart
              data={[{ taxa: pct }]}
              startAngle={180}
              endAngle={0}
              cy="78%"
              innerRadius="105%"
              outerRadius="140%"
            >
              <defs>
                <linearGradient id="grad-conversao" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--chart-2)" />
                  <stop offset="100%" stopColor="var(--chart-1)" />
                </linearGradient>
              </defs>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar
                dataKey="taxa"
                fill="url(#grad-conversao)"
                cornerRadius={10}
                background={{ fill: "var(--border)" }}
                {...ANIMACAO}
              />
            </RadialBarChart>
          </ChartContainer>
          <p className="absolute inset-x-0 bottom-6 text-center">
            <span className="block text-4xl font-semibold tabular-nums">
              {conversao.taxa === null ? "–" : `${pct}%`}
            </span>
            <span className="text-xs text-muted-foreground">
              {conversao.taxa === null ? "Nenhum teste terminou ainda" : "de conversão"}
            </span>
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border py-5 text-center">
        {[
          ["Em teste", emTeste],
          ["Assinaram", conversao.convertidos],
          ["Não assinaram", conversao.naoConvertidos],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="px-2">
            <dt className="text-sm text-muted-foreground">{rotulo}</dt>
            <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
