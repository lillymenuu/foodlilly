"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ANIMACAO, Caixa, EIXO, GRADE } from "@/components/graficos-base";
import { ChartContainer } from "@/components/ui/chart";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatarMoeda } from "@/lib/numero-br";

import type { Dre } from "./calculo";

type Passo = {
  rotulo: string;
  curto: string;
  /** Total (barra a partir do zero) ou variação (barra flutuante). */
  tipo: "total" | "saida" | "entrada";
  valor: number;
};

/**
 * Cores: totais em azul (`--chart-1`), saídas em laranja (`--highlight-strong`) e entradas
 * em verde (`--success`). Cada barra também leva o valor com sinal, então a cor não é a
 * única pista.
 */
export const CORES_CASCATA = {
  total: "var(--chart-1)",
  saida: "var(--highlight-strong)",
  entrada: "var(--success)",
};

const moedaCurta = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    maximumFractionDigits: 1,
  });

export function passosDaCascata(d: Dre): Passo[] {
  const passos: Passo[] = [
    { rotulo: "Receita bruta", curto: "Receita", tipo: "total", valor: d.receitaBruta },
    { rotulo: "Impostos sobre vendas", curto: "Impostos", tipo: "saida", valor: d.impostos },
    { rotulo: "CMV", curto: "CMV", tipo: "saida", valor: d.cmv },
    { rotulo: "Custos de venda e entrega", curto: "Vendas", tipo: "saida", valor: d.custosVenda },
    { rotulo: "Despesas fixas", curto: "Fixas", tipo: "saida", valor: d.despesasFixas },
    { rotulo: "Resultado operacional", curto: "Operac.", tipo: "total", valor: d.resultadoOperacional },
  ];
  const naoOperacional = d.receitasNaoOperacionais - d.investimentos;
  if (d.receitasNaoOperacionais || d.investimentos) {
    passos.push(
      {
        rotulo: "Não operacional (receitas − investimentos)",
        curto: "Não op.",
        tipo: naoOperacional >= 0 ? "entrada" : "saida",
        valor: Math.abs(naoOperacional),
      },
      { rotulo: "Resultado líquido", curto: "Líquido", tipo: "total", valor: d.resultadoLiquido },
    );
  }
  return passos;
}

/** Cada passo vira uma barra [de, até]: totais a partir do zero, os outros a partir do anterior. */
function barrasDaCascata(dre: Dre) {
  let nivel = 0;
  const barras = [];
  for (const p of passosDaCascata(dre)) {
    let de: number;
    let ate: number;
    if (p.tipo === "total") {
      de = 0;
      ate = p.valor;
    } else {
      de = nivel;
      ate = p.tipo === "saida" ? nivel - p.valor : nivel + p.valor;
    }
    nivel = ate;
    const sinal = p.tipo === "saida" ? "−" : p.tipo === "entrada" ? "+" : "";
    barras.push({
      ...p,
      faixa: [Math.min(de, ate), Math.max(de, ate)] as [number, number],
      texto: `${sinal}${moedaCurta(p.valor)}`,
    });
  }
  return barras;
}

export function Cascata({ dre }: { dre: Dre }) {
  const deitado = useIsMobile();
  const dados = barrasDaCascata(dre);

  const tooltip = (
    <Tooltip
      cursor={{ fill: "var(--muted)", radius: 6 }}
      content={({ active, payload }) => {
        const d = payload?.[0]?.payload as (typeof dados)[number] | undefined;
        if (!active || !d) return null;
        return (
          <Caixa
            titulo={d.rotulo}
            linhas={[
              {
                cor: CORES_CASCATA[d.tipo],
                rotulo: d.tipo === "total" ? "Total" : d.tipo === "saida" ? "Sai" : "Entra",
                valor: formatarMoeda(d.valor),
              },
            ]}
          />
        );
      }}
    />
  );

  return (
    <ChartContainer
      config={{ faixa: { label: "Valor", color: "var(--chart-1)" } }}
      className="aspect-auto w-full"
      style={{ height: deitado ? dados.length * 40 + 8 : 300 }}
    >
      <BarChart
        data={dados}
        layout={deitado ? "vertical" : "horizontal"}
        margin={deitado ? { top: 0, right: 64, left: 0, bottom: 0 } : { top: 24, right: 8, left: 4, bottom: 0 }}
      >
        {deitado ? (
          <>
            <XAxis type="number" hide domain={["dataMin", "dataMax"]} />
            <YAxis type="category" dataKey="curto" {...EIXO} width={64} />
            <ReferenceLine x={0} stroke="var(--border)" />
          </>
        ) : (
          <>
            <CartesianGrid {...GRADE} />
            <XAxis dataKey="curto" {...EIXO} interval={0} />
            <YAxis {...EIXO} width={72} tickFormatter={moedaCurta} />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.4} />
          </>
        )}
        {tooltip}
        <Bar dataKey="faixa" radius={6} maxBarSize={deitado ? 20 : 48} {...ANIMACAO}>
          {dados.map((d) => (
            <Cell key={d.rotulo} fill={CORES_CASCATA[d.tipo]} />
          ))}
          <LabelList
            dataKey="texto"
            position={deitado ? "right" : "top"}
            offset={8}
            fontSize={12}
            fontWeight={600}
            fill="var(--foreground)"
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
