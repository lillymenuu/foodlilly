"use client";

import { useState } from "react";
import Link from "next/link";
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
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";

import {
  ANIMACAO,
  Abas,
  Caixa,
  EIXO,
  GRADE,
  mesAno,
} from "@/components/graficos-base";
import { ChartContainer } from "@/components/ui/chart";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatarMoeda } from "@/lib/numero-br";

import type { MesFinanceiro, ProdutoMargem } from "./dados";

const pct = (n: number, casas = 1) =>
  `${n.toLocaleString("pt-BR", { maximumFractionDigits: casas })}%`;

/** R$ 2,3 mil, para eixos e rótulos curtos. */
const moedaCurta = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    maximumFractionDigits: 1,
  });

/** Nome curto no eixo (o nome inteiro fica no tooltip). */
const curto = (nome: string) => (nome.length > 10 ? `${nome.slice(0, 9).trimEnd()}…` : nome);

export function Cabecalho({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string;
  subtitulo: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        <p className="text-sm text-muted-foreground">{subtitulo}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-4">{children}</div>}
    </div>
  );
}

export function Vazio({
  texto,
  href,
  acao,
}: {
  texto: string;
  href: string;
  acao: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-10 text-center">
      <p className="max-w-xs text-sm text-muted-foreground">{texto}</p>
      <Link
        href={href}
        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-foreground/10 transition-colors hover:bg-muted"
      >
        {acao}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

// ------------------------------------------------------------------ Margem por produto (barras)

const MAXIMO_BARRAS = 12;

export function GraficoMargens({
  produtos,
  meta,
}: {
  produtos: ProdutoMargem[];
  meta: number;
}) {
  const [ordem, setOrdem] = useState<"maiores" | "menores">("maiores");
  const deitado = useIsMobile();
  const ordenados = [...produtos].sort((a, b) =>
    ordem === "maiores" ? b.margem - a.margem : a.margem - b.margem,
  );
  const dados = ordenados
    .slice(0, MAXIMO_BARRAS)
    .map((p) => ({ ...p, rotulo: curto(p.nome) }));

  return (
    <section className="flex h-full flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <Cabecalho
        titulo="Margem dos produtos"
        subtitulo={
          produtos.length > MAXIMO_BARRAS
            ? `As ${MAXIMO_BARRAS} ${ordem} margens de ${produtos.length} produtos · meta de ${pct(meta)}`
            : `Margem de cada produto precificado · meta de ${pct(meta)}`
        }
      >
        {produtos.length > 0 && (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <span aria-hidden className="w-4 border-t-2 border-dashed border-highlight-strong" />
            Meta {pct(meta)}
          </span>
        )}
        {produtos.length > 1 && (
          <Abas
            rotulo="Mostrar margens"
            opcoes={{ maiores: "Maiores", menores: "Menores" }}
            valor={ordem}
            onValor={setOrdem}
          />
        )}
      </Cabecalho>
      {dados.length === 0 ? (
        <Vazio
          texto="Cadastre a ficha técnica de um produto para ver a margem de cada um aqui."
          href="/modulo-precificacao/receitas/produtos"
          acao="Cadastrar produto"
        />
      ) : (
        <ChartContainer
          config={{ margem: { label: "Margem", color: "var(--chart-1)" } }}
          className={cn(
            "aspect-auto w-full",
            deitado ? undefined : "min-h-64 flex-1",
          )}
          style={deitado ? { height: dados.length * 36 + 8 } : undefined}
        >
          {/* No celular as barras ficam deitadas, com o nome inteiro à esquerda. */}
          <BarChart
            data={dados}
            layout={deitado ? "vertical" : "horizontal"}
            margin={
              deitado
                ? { top: 0, right: 40, left: 0, bottom: 0 }
                : { top: 22, right: 4, left: -20, bottom: 0 }
            }
          >
            <defs>
              <linearGradient
                id="grad-margem"
                x1="0"
                y1="0"
                x2={deitado ? "1" : "0"}
                y2={deitado ? "0" : "1"}
              >
                <stop offset="0%" stopColor={deitado ? "var(--chart-1)" : "var(--chart-2)"} />
                <stop offset="100%" stopColor={deitado ? "var(--chart-2)" : "var(--chart-1)"} />
              </linearGradient>
            </defs>
            {deitado ? (
              <>
                <XAxis type="number" hide domain={[0, (max: number) => Math.max(max, meta)]} />
                <YAxis
                  type="category"
                  dataKey="nome"
                  {...EIXO}
                  width={104}
                  tickFormatter={(n: string) => (n.length > 13 ? `${n.slice(0, 11).trimEnd()}…` : n)}
                />
              </>
            ) : (
              <>
                <CartesianGrid {...GRADE} />
                <XAxis dataKey="rotulo" {...EIXO} interval={0} fontSize={11} />
                <YAxis {...EIXO} tickFormatter={(v: number) => `${v}%`} />
              </>
            )}
            <ReferenceLine
              {...(deitado ? { x: meta } : { y: meta })}
              stroke="var(--highlight-strong)"
              strokeDasharray="5 4"
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", radius: 6 }}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
                if (!active || !d) return null;
                return (
                  <Caixa
                    titulo={d.nome}
                    linhas={[
                      { cor: "var(--chart-1)", rotulo: "Margem", valor: pct(d.margem) },
                      {
                        rotulo: d.margem >= meta ? "Na meta" : "Abaixo da meta",
                        valor: `${d.margem >= meta ? "+" : ""}${pct(d.margem - meta)}`,
                      },
                    ]}
                  />
                );
              }}
            />
            <Bar
              dataKey="margem"
              fill="url(#grad-margem)"
              radius={deitado ? 8 : 10}
              maxBarSize={deitado ? 18 : 28}
              activeBar={{ fillOpacity: 0.85 }}
              {...ANIMACAO}
            >
              <LabelList
                dataKey="margem"
                position={deitado ? "right" : "top"}
                offset={8}
                fontSize={12}
                fill="var(--muted-foreground)"
                formatter={(v) => pct(Number(v), 0)}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Produtos na meta (arco)

export function CardMeta({
  produtos,
  meta,
}: {
  produtos: ProdutoMargem[];
  meta: number;
}) {
  const total = produtos.length;
  const naMeta = produtos.filter((p) => p.margem >= meta).length;
  const fracao = total ? naMeta / total : 0;
  const media = total ? produtos.reduce((s, p) => s + p.margem, 0) / total : 0;
  const abaixo = total - naMeta;

  const mensagem = !total
    ? "Quando houver produtos com preço, você vê aqui quantos atingem a sua meta de margem."
    : abaixo === 0
      ? "Todos os seus produtos atingem a meta. Continue assim!"
      : `${abaixo} ${abaixo === 1 ? "produto está" : "produtos estão"} abaixo da meta. Vale revisar o preço ou os custos.`;

  return (
    <section className="flex h-full flex-col rounded-2xl border bg-muted">
      <div className="flex flex-1 flex-col gap-2 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-border sm:p-6">
        <Cabecalho
          titulo="Produtos na meta"
          subtitulo={`Com margem igual ou acima de ${pct(meta)}`}
        />
        <div className="relative mx-auto h-48 w-full max-w-72">
          <ChartContainer
            config={{ fracao: { label: "Na meta", color: "var(--chart-1)" } }}
            className="aspect-auto h-full w-full"
          >
            <RadialBarChart
              data={[{ fracao: Math.round(fracao * 100) }]}
              startAngle={180}
              endAngle={0}
              cy="78%"
              innerRadius="105%"
              outerRadius="140%"
            >
              <defs>
                <linearGradient id="grad-meta" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--chart-2)" />
                  <stop offset="100%" stopColor="var(--chart-1)" />
                </linearGradient>
              </defs>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar
                dataKey="fracao"
                fill="url(#grad-meta)"
                cornerRadius={10}
                background={{ fill: "var(--border)" }}
                {...ANIMACAO}
              />
            </RadialBarChart>
          </ChartContainer>
          <p className="absolute inset-x-0 bottom-6 text-center">
            <span className="block text-4xl font-semibold tabular-nums">
              {total ? pct(fracao * 100, 0) : "–"}
            </span>
            <span className="text-xs text-muted-foreground">
              {total ? `${naMeta} de ${total} produtos` : "Nenhum produto ainda"}
            </span>
          </p>
        </div>
        <p className="mx-auto max-w-xs text-center text-sm text-muted-foreground">
          {mensagem}
        </p>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border py-5 text-center">
        {[
          ["Meta", pct(meta)],
          ["Margem média", total ? pct(media) : "–"],
          ["Abaixo", total ? abaixo.toLocaleString("pt-BR") : "–"],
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

// ------------------------------------------------------------------ Receitas × despesas (áreas)

/** Azul e azul-claro do TailAdmin (par validado para daltonismo). */
const CORES = { receitas: "var(--chart-1)", despesas: "var(--chart-2)" };
const ROTULOS = { receitas: "Receitas", despesas: "Despesas" };

export function GraficoFinanceiro({ meses }: { meses: MesFinanceiro[] }) {
  const celular = useIsMobile();
  const [periodo, setPeriodo] = useState<"6" | "12">("12");
  const dados = meses.slice(-Number(periodo)).map((m) => ({
    ...m,
    rotulo: mesAno(m.mes),
  }));
  const vazio = meses.every((m) => m.receitas === 0 && m.despesas === 0);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <Cabecalho
        titulo="Receitas e despesas"
        subtitulo="Gastos e recebimentos do Financeiro, pagos e a pagar"
      >
        {!vazio && (
          <div className="flex flex-wrap items-center gap-4">
            <ul className="flex gap-4 text-sm text-muted-foreground">
              {(["receitas", "despesas"] as const).map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: CORES[k] }} />
                  {ROTULOS[k]}
                </li>
              ))}
            </ul>
            <Abas
              rotulo="Período"
              opcoes={{ "6": "6 meses", "12": "12 meses" }}
              valor={periodo}
              onValor={setPeriodo}
            />
          </div>
        )}
      </Cabecalho>
      {vazio ? (
        <Vazio
          texto="Lance seus gastos e recebimentos para acompanhar o caixa mês a mês."
          href="/modulo-financeiro/gastos-recebimentos"
          acao="Abrir o Financeiro"
        />
      ) : (
        <ChartContainer
          config={{
            receitas: { label: ROTULOS.receitas, color: CORES.receitas },
            despesas: { label: ROTULOS.despesas, color: CORES.despesas },
          }}
          className="aspect-auto h-64 w-full sm:h-72"
        >
          <AreaChart
            data={dados}
            margin={{ top: 12, right: 64, left: 0, bottom: 0 }}
          >
            <defs>
              {(["receitas", "despesas"] as const).map((k) => (
                <linearGradient key={k} id={`grad-${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CORES[k]} stopOpacity={0.45} />
                  <stop offset="100%" stopColor={CORES[k]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid {...GRADE} />
            <XAxis dataKey="rotulo" {...EIXO} minTickGap={12} />
            <YAxis {...EIXO} width={celular ? 60 : 72} tickFormatter={moedaCurta} />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
                if (!active || !d) return null;
                return (
                  <Caixa
                    titulo={d.rotulo}
                    linhas={[
                      { cor: CORES.receitas, rotulo: "Receitas", valor: formatarMoeda(d.receitas) },
                      { cor: CORES.despesas, rotulo: "Despesas", valor: formatarMoeda(d.despesas) },
                      { rotulo: "Resultado", valor: formatarMoeda(d.receitas - d.despesas) },
                    ]}
                  />
                );
              }}
            />
            {(["receitas", "despesas"] as const).map((k) => (
              <Area
                key={k}
                type="linear"
                dataKey={k}
                stroke={CORES[k]}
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
                        {moedaCurta(Number(value))}
                      </text>
                    ) : null
                  }
                />
              </Area>
            ))}
          </AreaChart>
        </ChartContainer>
      )}
    </section>
  );
}
