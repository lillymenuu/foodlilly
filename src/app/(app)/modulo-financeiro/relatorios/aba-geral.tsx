"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CreditCard, Percent, TrendingDown, TrendingUp, Wallet } from "lucide-react";

import { ANIMACAO, Caixa, EIXO, GRADE } from "@/components/graficos-base";
import { ChartContainer } from "@/components/ui/chart";
import { formatarMoeda } from "@/lib/numero-br";

import { Bloco, CORES_FLUXO, Legenda, Variacao, moedaCurta } from "../_comum/pecas";
import { GRUPOS } from "../contas/catalogo-categorias";
import { FORMAS } from "../gastos-recebimentos/tipos";
import {
  agrupamentoPara,
  porForma,
  porGrupo,
  porSubcategoria,
  serie,
  totais,
} from "./calculo";
import { Kpi, ListaBarras, pct } from "./pecas";
import type { Contexto } from "./tela-relatorios";

const NOME_AGRUPAMENTO = { dia: "por dia", semana: "por semana", mes: "por mês" };

export function AbaGeral({ ctx }: { ctx: Contexto }) {
  const { inicio, fim } = ctx.filtros.periodo;
  const t = totais(ctx.lancs);
  const a = totais(ctx.anteriores);
  const por = agrupamentoPara(inicio, fim);
  const pontos = useMemo(() => serie(ctx.lancs, inicio, fim, por), [ctx.lancs, inicio, fim, por]);
  const grupos = porGrupo(ctx.lancs).filter((g) => g.total > 0);
  const gastos = porSubcategoria(ctx.lancs, ctx.anteriores, false).filter((i) => i.total > 0);
  const receitas = porSubcategoria(ctx.lancs, ctx.anteriores, true).filter((i) => i.total > 0);
  const formas = porForma(ctx.lancs, FORMAS);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi
          icone={TrendingUp}
          rotulo="Total de receitas"
          valor={t.entradas}
          selo={<Variacao atual={t.entradas} anterior={a.entradas} />}
          rodape={`${ctx.lancs.filter((l) => l.grupo === "recebimentos").length} recebimentos`}
        />
        <Kpi
          icone={TrendingDown}
          rotulo="Total de despesas"
          valor={t.saidas}
          selo={<Variacao atual={t.saidas} anterior={a.saidas} melhorMaior={false} />}
          rodape={`${ctx.lancs.filter((l) => l.grupo !== "recebimentos").length} gastos`}
        />
        <Kpi
          icone={Wallet}
          rotulo="Resultado"
          valor={t.resultado}
          tom={t.resultado >= 0 ? "positivo" : "negativo"}
          selo={<Variacao atual={t.resultado} anterior={a.resultado} />}
          rodape="Receitas − despesas"
        />
        <Kpi
          icone={Percent}
          rotulo="Margem de lucro"
          texto={pct(t.margem)}
          tom={t.margem !== null && t.margem < 0 ? "negativo" : undefined}
          rodape="Resultado ÷ receitas"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Bloco
          titulo="Entradas e saídas"
          subtitulo={`Valores ${NOME_AGRUPAMENTO[por]} no período`}
          className="xl:col-span-2"
          acoes={
            <Legenda
              itens={[
                { cor: CORES_FLUXO.entradas, rotulo: "Entradas" },
                { cor: CORES_FLUXO.saidas, rotulo: "Saídas" },
              ]}
            />
          }
        >
          <ChartContainer
            config={{
              entradas: { label: "Entradas", color: CORES_FLUXO.entradas },
              saidas: { label: "Saídas", color: CORES_FLUXO.saidas },
            }}
            className="aspect-auto h-72 w-full"
          >
            <BarChart data={pontos} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
              <CartesianGrid {...GRADE} />
              <XAxis dataKey="rotulo" {...EIXO} minTickGap={12} />
              <YAxis {...EIXO} width={68} tickFormatter={moedaCurta} />
              <Tooltip
                cursor={{ fill: "var(--muted)", radius: 6 }}
                content={({ active, payload }) => {
                  const d = payload?.[0]?.payload as (typeof pontos)[number] | undefined;
                  if (!active || !d) return null;
                  return (
                    <Caixa
                      titulo={d.titulo}
                      linhas={[
                        { cor: CORES_FLUXO.entradas, rotulo: "Entradas", valor: formatarMoeda(d.entradas) },
                        { cor: CORES_FLUXO.saidas, rotulo: "Saídas", valor: formatarMoeda(d.saidas) },
                        { rotulo: "Resultado", valor: formatarMoeda(d.entradas - d.saidas) },
                      ]}
                    />
                  );
                }}
              />
              <Bar dataKey="entradas" fill={CORES_FLUXO.entradas} radius={[4, 4, 0, 0]} maxBarSize={18} {...ANIMACAO} />
              <Bar dataKey="saidas" fill={CORES_FLUXO.saidas} radius={[4, 4, 0, 0]} maxBarSize={18} {...ANIMACAO} />
            </BarChart>
          </ChartContainer>
        </Bloco>

        <Bloco titulo="Para onde foi o dinheiro" subtitulo={`${formatarMoeda(t.saidas)} em saídas, por tipo`}>
          {grupos.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma saída no período.</p>
          ) : (
            <>
              <ChartContainer
                config={Object.fromEntries(grupos.map((g) => [g.grupo, { label: GRUPOS[g.grupo].rotulo, color: g.cor }]))}
                className="mx-auto aspect-square h-48"
              >
                <PieChart>
                  <Tooltip
                    content={({ active, payload }) => {
                      const d = payload?.[0]?.payload as (typeof grupos)[number] | undefined;
                      if (!active || !d) return null;
                      return (
                        <Caixa
                          titulo={GRUPOS[d.grupo].rotulo}
                          linhas={[{ cor: d.cor, rotulo: pct(d.total / t.saidas), valor: formatarMoeda(d.total) }]}
                        />
                      );
                    }}
                  />
                  <Pie
                    data={grupos}
                    dataKey="total"
                    nameKey="grupo"
                    innerRadius="58%"
                    outerRadius="95%"
                    paddingAngle={2}
                    cornerRadius={4}
                    stroke="var(--card)"
                    {...ANIMACAO}
                  >
                    {grupos.map((g) => (
                      <Cell key={g.grupo} fill={g.cor} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <ul className="flex flex-col gap-2 text-sm">
                {grupos.map((g) => (
                  <li key={g.grupo} className="flex items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-sm" style={{ background: g.cor }} />
                    <span className="min-w-0 flex-1 truncate">{GRUPOS[g.grupo].rotulo}</span>
                    <span className="font-semibold tabular-nums">{formatarMoeda(g.total)}</span>
                    <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                      {pct(g.total / t.saidas, 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Bloco>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Bloco titulo="Maiores gastos" subtitulo="Por categoria, com a variação sobre o período anterior">
          <ListaBarras
            vazio="Nenhum gasto no período."
            cor="bg-highlight-strong"
            fundo="bg-highlight-soft"
            itens={gastos.slice(0, 8).map((g) => ({
              chave: `${g.principal}|${g.nome}`,
              nome: g.nome,
              detalhe: g.principal,
              total: g.total,
              extra: <Variacao atual={g.total} anterior={g.anterior} melhorMaior={false} />,
            }))}
          />
        </Bloco>
        <Bloco titulo="Principais recebimentos" subtitulo="De onde veio o dinheiro">
          <ListaBarras
            vazio="Nenhum recebimento no período."
            itens={receitas.slice(0, 8).map((g) => ({
              chave: `${g.principal}|${g.nome}`,
              nome: g.nome,
              detalhe: g.principal,
              total: g.total,
              extra: <Variacao atual={g.total} anterior={g.anterior} />,
            }))}
          />
        </Bloco>
        <Bloco titulo="Formas de pagamento" subtitulo="Entradas e saídas somadas" icone={CreditCard}>
          <ListaBarras
            vazio="Nenhum lançamento no período."
            itens={formas.map((f) => ({ chave: f.nome, nome: f.nome, total: f.total }))}
          />
        </Bloco>
      </div>
    </>
  );
}
