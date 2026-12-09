"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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
    <div role="radiogroup" aria-label={rotulo} className="flex rounded-lg bg-muted p-0.5">
      {(Object.keys(opcoes) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={valor === k}
          onClick={() => onValor(k)}
          className={cn(
            "rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            valor === k
              ? "bg-card text-foreground shadow-sm"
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
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Novos cadastros</h2>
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
        config={{ cadastros: { label: "Cadastros", color: "var(--serie-1)" } }}
        className="aspect-auto h-64 w-full"
      >
        <BarChart data={dados} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="rotulo"
            tickLine={false}
            axisLine={false}
            fontSize={11}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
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
                      cor: "var(--serie-1)",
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
            fill="var(--serie-1)"
            radius={[4, 4, 0, 0]}
            maxBarSize={modo === "dia" ? 18 : 32}
            activeBar={{ fillOpacity: 0.85 }}
            {...ANIMACAO}
          />
        </BarChart>
      </ChartContainer>
    </section>
  );
}

// ------------------------------------------------------------------ Evolução (áreas)

const CORES_EVOLUCAO = { clientes: "var(--serie-1)", assinantes: "var(--serie-2)" };

export function GraficoEvolucao({ evolucao }: Pick<Indicadores, "evolucao">) {
  const dados = evolucao.map((e) => ({ ...e, rotulo: mesAno(e.mes) }));
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Evolução</h2>
          <p className="text-sm text-muted-foreground">
            Total de clientes e assinantes no fim de cada mês
          </p>
        </div>
        <ul className="flex gap-4 text-xs font-medium">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: CORES_EVOLUCAO.clientes }} />
            Clientes cadastrados
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: CORES_EVOLUCAO.assinantes }} />
            Assinantes
          </li>
        </ul>
      </div>
      <ChartContainer
        config={{
          clientes: { label: "Clientes", color: CORES_EVOLUCAO.clientes },
          assinantes: { label: "Assinantes", color: CORES_EVOLUCAO.assinantes },
        }}
        className="aspect-auto h-64 w-full"
      >
        <AreaChart data={dados} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <defs>
            {(["clientes", "assinantes"] as const).map((k) => (
              <linearGradient key={k} id={`grad-${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CORES_EVOLUCAO[k]} stopOpacity={0.25} />
                <stop offset="100%" stopColor={CORES_EVOLUCAO[k]} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="rotulo" tickLine={false} axisLine={false} fontSize={11} minTickGap={12} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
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
              type="monotone"
              dataKey={k}
              stroke={CORES_EVOLUCAO[k]}
              strokeWidth={2}
              fill={`url(#grad-${k})`}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
              {...ANIMACAO}
            />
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
    <section className="flex flex-col rounded-2xl bg-card ring-1 ring-foreground/10">
      <div className="flex flex-1 flex-col gap-2 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold">Conversão do teste</h2>
          <p className="text-sm text-muted-foreground">
            Clientes que assinaram depois dos 7 dias grátis
          </p>
        </div>
        <div className="relative mx-auto h-44 w-full max-w-64">
          <ChartContainer
            config={{ taxa: { label: "Conversão", color: "var(--serie-1)" } }}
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
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar
                dataKey="taxa"
                fill="var(--serie-1)"
                cornerRadius={8}
                background={{ fill: "var(--muted)" }}
                {...ANIMACAO}
              />
            </RadialBarChart>
          </ChartContainer>
          <p className="absolute inset-x-0 bottom-6 text-center">
            <span className="block text-3xl font-bold tabular-nums">
              {conversao.taxa === null ? "–" : `${pct}%`}
            </span>
            <span className="text-xs text-muted-foreground">
              {conversao.taxa === null ? "Nenhum teste terminou ainda" : "de conversão"}
            </span>
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 divide-x rounded-b-2xl border-t bg-muted/50 py-4 text-center">
        {[
          ["Em teste", emTeste],
          ["Assinaram", conversao.convertidos],
          ["Não assinaram", conversao.naoConvertidos],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="px-2">
            <dt className="text-xs text-muted-foreground">{rotulo}</dt>
            <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
