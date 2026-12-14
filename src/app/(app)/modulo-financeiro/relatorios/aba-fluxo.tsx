"use client";

import { Layer, Rectangle, Sankey, Tooltip } from "recharts";
import { GitFork } from "lucide-react";

import { Caixa } from "@/components/graficos-base";
import { ChartContainer } from "@/components/ui/chart";
import { formatarMoeda } from "@/lib/numero-br";

import { Bloco, Legenda, moedaCurta } from "../_comum/pecas";
import { GRUPOS } from "../contas/catalogo-categorias";
import { porGrupo, porSubcategoria, totais } from "./calculo";
import { pct } from "./pecas";
import type { Contexto } from "./tela-relatorios";

type No = { name: string; cor: string; valor: number };

const COR_ENTRADA = "var(--chart-1)";
const COR_CAIXA = "var(--primary-strong)";
const COR_SOBRA = "var(--success)";
const COR_SALDO = "var(--muted-foreground)";
const MAXIMO_ENTRADAS = 5;

/** Nós e ligações: receitas → caixa do período → grupos de gasto (+ sobra ou saldo usado). */
function montarFluxo(ctx: Contexto) {
  const t = totais(ctx.lancs);
  const receitas = porSubcategoria(ctx.lancs, [], true).filter((r) => r.total > 0);
  const principais = receitas.slice(0, MAXIMO_ENTRADAS);
  const outras = receitas.slice(MAXIMO_ENTRADAS).reduce((s, r) => s + r.total, 0);
  const entradas: No[] = principais.map((r) => ({ name: r.nome, cor: COR_ENTRADA, valor: r.total }));
  if (outras > 0) entradas.push({ name: "Outras receitas", cor: COR_ENTRADA, valor: outras });
  const falta = t.saidas - t.entradas;
  if (falta > 0) entradas.push({ name: "Saldo das contas", cor: COR_SALDO, valor: falta });

  const saidas: No[] = porGrupo(ctx.lancs)
    .filter((g) => g.total > 0)
    .map((g) => ({ name: GRUPOS[g.grupo].rotulo, cor: g.cor, valor: g.total }));
  if (t.resultado > 0) saidas.push({ name: "Sobra do período", cor: COR_SOBRA, valor: t.resultado });

  const caixa: No = { name: "Caixa do período", cor: COR_CAIXA, valor: Math.max(t.entradas, t.saidas) };
  const nodes = [...entradas, caixa, ...saidas];
  const iCaixa = entradas.length;
  const links = [
    ...entradas.map((e, i) => ({ source: i, target: iCaixa, value: e.valor })),
    ...saidas.map((s, i) => ({ source: iCaixa, target: iCaixa + 1 + i, value: s.valor })),
  ];
  return { nodes, links, t, falta };
}

export function AbaFluxo({ ctx }: { ctx: Contexto }) {
  const { nodes, links, t, falta } = montarFluxo(ctx);
  const total = Math.max(t.entradas, t.saidas);
  const vazio = links.every((l) => l.value <= 0);

  return (
    <Bloco
      titulo="Fluxo do dinheiro"
      subtitulo="De onde veio, passando pelo caixa, até para onde foi"
      icone={GitFork}
      acoes={
        <Legenda
          itens={[
            { cor: COR_ENTRADA, rotulo: "Receitas" },
            ...porGrupo(ctx.lancs)
              .filter((g) => g.total > 0)
              .map((g) => ({ cor: g.cor, rotulo: GRUPOS[g.grupo].rotulo })),
            ...(t.resultado > 0 ? [{ cor: COR_SOBRA, rotulo: "Sobra" }] : []),
            ...(falta > 0 ? [{ cor: COR_SALDO, rotulo: "Saldo das contas" }] : []),
          ]}
        />
      }
    >
      {vazio ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Sem valores para mostrar no período.</p>
      ) : (
        // No celular o diagrama mantém a largura mínima e rola para o lado (os rótulos não cabem em 360 px).
        <>
        <p className="text-xs text-muted-foreground sm:hidden">Arraste para o lado para ver o diagrama inteiro.</p>
        <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <ChartContainer config={{}} className="aspect-auto w-full min-w-[40rem]" style={{ height: Math.max(nodes.length * 44, 320) + 40 }}>
          <Sankey
            data={{ nodes, links }}
            nodePadding={24}
            nodeWidth={12}
            linkCurvature={0.5}
            iterations={64}
            margin={{ top: 28, bottom: 28, left: 0, right: 180 }}
            link={({ sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload }) => {
              const alvo = (payload as unknown as { target: No }).target;
              const origem = (payload as unknown as { source: No }).source;
              const cor = alvo.name === "Caixa do período" ? origem.cor : alvo.cor;
              return (
                <path
                  d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
                  fill="none"
                  stroke={cor}
                  strokeOpacity={0.28}
                  strokeWidth={Math.max(linkWidth, 1)}
                />
              );
            }}
            node={({ x, y, width, height, payload }) => {
              const n = payload as unknown as No & { depth: number };
              const direita = n.depth === 2;
              const meio = n.depth === 1;
              const tx = meio ? x + width / 2 : direita ? x + width + 8 : x + width + 8;
              return (
                <Layer>
                  <Rectangle x={x} y={y} width={width} height={height} fill={n.cor} radius={3} />
                  <text
                    x={tx}
                    y={meio ? y - 8 : y + height / 2 - 2}
                    textAnchor={meio ? "middle" : "start"}
                    fontSize={12}
                    fontWeight={600}
                    fill="var(--foreground)"
                  >
                    {n.name}
                  </text>
                  <text
                    x={tx}
                    y={meio ? y + height + 16 : y + height / 2 + 13}
                    textAnchor={meio ? "middle" : "start"}
                    fontSize={11}
                    fill="var(--muted-foreground)"
                  >
                    {`${moedaCurta(n.valor)} · ${pct(total ? n.valor / total : null, 0)}`}
                  </text>
                </Layer>
              );
            }}
          >
            <Tooltip
              content={({ active, payload }) => {
                const item = payload?.[0];
                if (!active || !item) return null;
                const d = item.payload as { payload?: { source?: No; target?: No; name?: string; value?: number } };
                const p = d.payload;
                if (!p) return null;
                const titulo = p.source && p.target ? `${p.source.name} → ${p.target.name}` : (p.name ?? "");
                return <Caixa titulo={titulo} linhas={[{ rotulo: "Valor", valor: formatarMoeda(Number(item.value ?? p.value ?? 0)) }]} />;
              }}
            />
          </Sankey>
        </ChartContainer>
        </div>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        {falta > 0
          ? `As saídas passaram as entradas em ${formatarMoeda(falta)}: a diferença saiu do saldo das contas.`
          : `Sobraram ${formatarMoeda(t.resultado)} das receitas do período.`}
      </p>
    </Bloco>
  );
}
