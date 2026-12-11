"use client";

import { useMemo } from "react";
import { cn } from "cn";

import { formatarMoeda } from "@/lib/numero-br";

import { Bloco, Variacao } from "../_comum/pecas";
import { REFERENCIAS, montarDre, saude, type Nivel } from "../dre/calculo";
import { pct } from "./pecas";
import type { Contexto } from "./tela-relatorios";

const NIVEL: Record<Nivel, { rotulo: string; classe: string; barra: string }> = {
  bom: { rotulo: "Saudável", classe: "bg-success/10 text-success", barra: "bg-success" },
  atencao: { rotulo: "Atenção", classe: "bg-highlight-soft text-highlight-foreground", barra: "bg-highlight" },
  critico: { rotulo: "Crítico", classe: "bg-destructive/10 text-destructive", barra: "bg-destructive" },
};

export function AbaIndicadores({ ctx }: { ctx: Contexto }) {
  const d = useMemo(() => montarDre(ctx.lancs), [ctx.lancs]);
  const a = useMemo(() => montarDre(ctx.anteriores), [ctx.anteriores]);
  const s = saude(d);
  const margem = d.pct.margemLiquida;
  const nivelLiquida: Nivel | null = margem === null ? null : margem >= 0.1 ? "bom" : margem >= 0 ? "atencao" : "critico";
  const pef = d.pontoEquilibrio;
  const seguranca = pef !== null && d.receitaBruta > 0 ? (d.receitaBruta - pef) / d.receitaBruta : null;

  return (
    <>
      {d.receitaBruta === 0 && (
        <p className="rounded-xl bg-highlight-soft px-4 py-3 text-sm text-highlight-foreground">
          Sem vendas no período: os indicadores são porcentagens das vendas (categoria <strong>Vendas</strong>) e só aparecem quando houver receita.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Medidor
          rotulo="CMV"
          descricao="Custo das mercadorias ÷ vendas"
          valor={d.pct.cmv}
          anterior={a.pct.cmv}
          nivel={s.cmv}
          referencia={`Bom até ${pct(REFERENCIAS.cmv.bom, 0)}`}
          menorMelhor
        />
        <Medidor
          rotulo="Margem de contribuição"
          descricao="O que sobra das vendas para pagar os fixos"
          valor={d.pct.margemContribuicao}
          anterior={a.pct.margemContribuicao}
          nivel={s.margemContribuicao}
          referencia={`Boa a partir de ${pct(REFERENCIAS.margemContribuicao.bom, 0)}`}
        />
        <Medidor
          rotulo="Gastos fixos"
          descricao="Despesas fixas ÷ vendas"
          valor={d.pct.despesasFixas}
          anterior={a.pct.despesasFixas}
          nivel={s.despesasFixas}
          referencia={`Bom até ${pct(REFERENCIAS.despesasFixas.bom, 0)}`}
          menorMelhor
        />
        <Medidor
          rotulo="Lucratividade"
          descricao="Resultado líquido ÷ vendas"
          valor={margem}
          anterior={a.pct.margemLiquida}
          nivel={nivelLiquida}
          referencia="Boa a partir de 10%"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Bloco titulo="Ponto de equilíbrio" subtitulo="Quanto vender para pagar todas as despesas fixas">
          {pef === null ? (
            <p className="text-sm text-muted-foreground">
              {d.receitaBruta === 0
                ? "Aparece quando houver vendas no período."
                : "A margem de contribuição está zerada ou negativa: nenhuma venda a mais paga os fixos. Reveja preços e custos variáveis."}
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Numero rotulo="Vender no mínimo" valor={formatarMoeda(pef)} destaque />
                <Numero rotulo="Vendido no período" valor={formatarMoeda(d.receitaBruta)} />
                <Numero
                  rotulo="Margem de segurança"
                  valor={pct(seguranca)}
                  tom={seguranca !== null && seguranca < 0 ? "negativo" : "positivo"}
                />
              </div>
              <BarraEquilibrio vendido={d.receitaBruta} pef={pef} />
              <p className="text-sm text-muted-foreground">
                {seguranca !== null && seguranca >= 0
                  ? `As vendas passaram o ponto de equilíbrio em ${formatarMoeda(d.receitaBruta - pef)}: as vendas podem cair até ${pct(seguranca)} antes de dar prejuízo.`
                  : `Faltaram ${formatarMoeda(pef - d.receitaBruta)} em vendas para pagar os fixos do período.`}
              </p>
            </>
          )}
        </Bloco>

        <Bloco titulo="Sensibilidade" subtitulo="Como o ponto de equilíbrio muda">
          {pef === null || d.pct.margemContribuicao === null ? (
            <p className="text-sm text-muted-foreground">Aparece quando a margem de contribuição for positiva.</p>
          ) : (
            <Sensibilidade fixas={d.despesasFixas} mc={d.pct.margemContribuicao} />
          )}
        </Bloco>
      </div>

      <Bloco titulo="Resumo do período" subtitulo="Comparado ao período anterior">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { rotulo: "Receita bruta", atual: d.receitaBruta, antes: a.receitaBruta, maior: true },
            { rotulo: "Margem de contribuição", atual: d.margemContribuicao, antes: a.margemContribuicao, maior: true },
            { rotulo: "Gastos fixos", atual: d.despesasFixas, antes: a.despesasFixas, maior: false },
            { rotulo: "Resultado líquido", atual: d.resultadoLiquido, antes: a.resultadoLiquido, maior: true },
          ].map((i) => (
            <div key={i.rotulo} className="flex flex-col gap-1 rounded-xl bg-muted/50 p-3.5">
              <p className="text-xs text-muted-foreground">{i.rotulo}</p>
              <p className={cn("text-lg font-semibold tabular-nums", i.atual < 0 && "text-destructive")}>{formatarMoeda(i.atual)}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Variacao atual={i.atual} anterior={i.antes} melhorMaior={i.maior} />
                antes {formatarMoeda(i.antes)}
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Os indicadores usam as categorias principais (como na DRE). As referências são as usuais em alimentação: cada negócio tem a sua realidade.
        </p>
      </Bloco>
    </>
  );
}

function Medidor({
  rotulo,
  descricao,
  valor,
  anterior,
  nivel,
  referencia,
  menorMelhor,
}: {
  rotulo: string;
  descricao: string;
  valor: number | null;
  anterior: number | null;
  nivel: Nivel | null;
  referencia: string;
  menorMelhor?: boolean;
}) {
  const n = nivel ? NIVEL[nivel] : null;
  return (
    <article className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{rotulo}</p>
          <p className="text-xs text-muted-foreground">{descricao}</p>
        </div>
        {n && <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", n.classe)}>{n.rotulo}</span>}
      </div>
      <p className={cn("text-3xl font-bold tabular-nums", valor !== null && valor < 0 && "text-destructive")}>{pct(valor)}</p>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", n?.barra ?? "bg-muted-foreground")}
          style={{ width: `${valor === null ? 0 : Math.min(Math.max(valor, 0), 1) * 100}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{referencia}</span>
        {valor !== null && anterior !== null && (
          <span className="flex items-center gap-1">
            antes {pct(anterior)}
            {Math.abs(valor - anterior) >= 0.001 && (
              <span className={cn("font-medium", (menorMelhor ? valor < anterior : valor > anterior) ? "text-success" : "text-destructive")}>
                ({valor > anterior ? "+" : "−"}
                {(Math.abs(valor - anterior) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.)
              </span>
            )}
          </span>
        )}
      </div>
    </article>
  );
}

function Numero({ rotulo, valor, destaque, tom }: { rotulo: string; valor: string; destaque?: boolean; tom?: "positivo" | "negativo" }) {
  return (
    <div className={cn("rounded-xl p-3.5", destaque ? "bg-primary-soft" : "bg-muted/50")}>
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p
        className={cn(
          "mt-0.5 text-lg font-semibold tabular-nums",
          destaque && "text-primary",
          tom === "positivo" && "text-success",
          tom === "negativo" && "text-destructive",
        )}
      >
        {valor}
      </p>
    </div>
  );
}

function BarraEquilibrio({ vendido, pef }: { vendido: number; pef: number }) {
  const escala = Math.max(vendido, pef) * 1.1;
  const passou = vendido >= pef;
  return (
    <div className="flex flex-col gap-1.5 pt-5">
      <div className="relative h-3 rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", passou ? "bg-success" : "bg-destructive")}
          style={{ width: `${(vendido / escala) * 100}%` }}
        />
        <div className="absolute -top-5 bottom-0 flex flex-col items-center" style={{ left: `${(pef / escala) * 100}%` }}>
          <span className="-translate-x-1/2 text-[11px] font-medium whitespace-nowrap text-muted-foreground">Equilíbrio</span>
          <span className="h-full w-0.5 -translate-x-1/2 bg-foreground" />
        </div>
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>R$ 0</span>
        <span className={passou ? "text-success" : "text-destructive"}>{passou ? "Acima do equilíbrio" : "Abaixo do equilíbrio"}</span>
      </div>
    </div>
  );
}

function Sensibilidade({ fixas, mc }: { fixas: number; mc: number }) {
  const linhas = [
    { rotulo: "Hoje", fixas, mc },
    { rotulo: "Fixos 10% menores", fixas: fixas * 0.9, mc },
    { rotulo: "Fixos 10% maiores", fixas: fixas * 1.1, mc },
    { rotulo: "Margem +5 p.p.", fixas, mc: mc + 0.05 },
    { rotulo: "Margem −5 p.p.", fixas, mc: mc - 0.05 },
  ];
  const base = fixas / mc;
  return (
    <ul className="flex flex-col divide-y text-sm">
      {linhas.map((l) => {
        const v = l.mc > 0 ? l.fixas / l.mc : null;
        const dif = v === null ? null : v - base;
        return (
          <li key={l.rotulo} className="flex items-center justify-between gap-3 py-2.5">
            <span className={cn(l.rotulo === "Hoje" && "font-semibold")}>{l.rotulo}</span>
            <span className="flex items-center gap-2 tabular-nums">
              {dif !== null && Math.abs(dif) >= 0.01 && (
                <span className={cn("text-xs", dif < 0 ? "text-success" : "text-destructive")}>
                  {dif < 0 ? "−" : "+"}
                  {formatarMoeda(Math.abs(dif))}
                </span>
              )}
              <span className="font-semibold">{v === null ? "Sem equilíbrio" : formatarMoeda(v)}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
