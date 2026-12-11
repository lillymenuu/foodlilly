import type { GrupoFinanceiro } from "../contas/catalogo-categorias";

/**
 * DRE (Demonstração do Resultado) montada a partir dos lançamentos do Financeiro.
 * Cada lançamento entra numa linha pela categoria principal (a `chave` do catálogo).
 * Todas as porcentagens são sobre a **receita bruta** ("de cada R$ 100 vendidos").
 */

export type LancamentoDre = {
  data: string;
  grupo: GrupoFinanceiro;
  /** Chave da categoria principal (catálogo). */
  chave: string | null;
  /** Nome da categoria principal e da subcategoria. */
  principal: string;
  subcategoria: string;
  pessoa: string | null;
  valor: number;
  pago: boolean;
};

/** Caixa = só o que foi pago/recebido; competência = pela data, pago ou a pagar. */
export type Regime = "caixa" | "competencia";

/** Linhas da DRE (as principais do catálogo de cada uma). */
export const LINHAS = {
  receitaBruta: ["vendas"],
  impostos: ["impostos-vendas"],
  cmv: ["cmv"],
  custosVenda: ["custos-de-venda"],
  /** Despesas fixas, na ordem em que aparecem. */
  fixas: ["folha", "encargos", "freelancers", "ocupacao", "administrativo", "marketing", "manutencao", "taxas-licencas"],
  receitasNaoOperacionais: ["receitas-nao-operacionais"],
  investimentos: ["equipamentos", "investimentos", "financiamentos"],
} as const;

/** Se a principal não tiver chave (não deveria acontecer), vale a do grupo. */
const CHAVE_DO_GRUPO: Record<GrupoFinanceiro, string> = {
  recebimentos: "vendas",
  operacionais: "administrativo",
  variaveis: "cmv",
  pessoas: "folha",
  impostos: "taxas-licencas",
  aquisicoes: "investimentos",
};

export type Linha = {
  chave: string;
  nome: string;
  total: number;
  /** Subcategorias, da maior para a menor. */
  subcategorias: { nome: string; total: number }[];
};

export type Dre = {
  lancamentos: number;
  receitaBruta: number;
  impostos: number;
  receitaLiquida: number;
  cmv: number;
  lucroBruto: number;
  custosVenda: number;
  margemContribuicao: number;
  despesasFixas: number;
  resultadoOperacional: number;
  receitasNaoOperacionais: number;
  investimentos: number;
  resultadoLiquido: number;
  /** Uma linha por categoria principal usada. */
  linhas: Map<string, Linha>;
  /** Frações da receita bruta (null sem receita). */
  pct: {
    impostos: number | null;
    cmv: number | null;
    custosVenda: number | null;
    margemContribuicao: number | null;
    despesasFixas: number | null;
    margemOperacional: number | null;
    margemLiquida: number | null;
  };
  /** Receita bruta que paga todas as despesas fixas (null se a margem de contribuição for ≤ 0). */
  pontoEquilibrio: number | null;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

export function filtrarRegime(lancs: LancamentoDre[], regime: Regime) {
  return regime === "caixa" ? lancs.filter((l) => l.pago) : lancs;
}

export function montarDre(lancs: LancamentoDre[]): Dre {
  const linhas = new Map<string, Linha & { subs: Map<string, number> }>();
  for (const l of lancs) {
    const chave = l.chave ?? CHAVE_DO_GRUPO[l.grupo];
    const linha = linhas.get(chave) ?? { chave, nome: l.principal, total: 0, subcategorias: [], subs: new Map() };
    linha.total += l.valor;
    linha.subs.set(l.subcategoria, (linha.subs.get(l.subcategoria) ?? 0) + l.valor);
    linhas.set(chave, linha);
  }
  const final = new Map<string, Linha>();
  for (const [k, { subs, ...l }] of linhas)
    final.set(k, {
      ...l,
      total: r2(l.total),
      subcategorias: [...subs]
        .map(([nome, total]) => ({ nome, total: r2(total) }))
        .sort((a, b) => b.total - a.total),
    });

  const soma = (chaves: readonly string[]) => r2(chaves.reduce((s, k) => s + (final.get(k)?.total ?? 0), 0));

  const receitaBruta = soma(LINHAS.receitaBruta);
  const impostos = soma(LINHAS.impostos);
  const receitaLiquida = r2(receitaBruta - impostos);
  const cmv = soma(LINHAS.cmv);
  const lucroBruto = r2(receitaLiquida - cmv);
  const custosVenda = soma(LINHAS.custosVenda);
  const margemContribuicao = r2(lucroBruto - custosVenda);
  const despesasFixas = soma(LINHAS.fixas);
  const resultadoOperacional = r2(margemContribuicao - despesasFixas);
  const receitasNaoOperacionais = soma(LINHAS.receitasNaoOperacionais);
  const investimentos = soma(LINHAS.investimentos);
  const resultadoLiquido = r2(resultadoOperacional + receitasNaoOperacionais - investimentos);

  const sobre = (v: number) => (receitaBruta > 0 ? v / receitaBruta : null);
  const mcPct = sobre(margemContribuicao);

  return {
    lancamentos: lancs.length,
    receitaBruta,
    impostos,
    receitaLiquida,
    cmv,
    lucroBruto,
    custosVenda,
    margemContribuicao,
    despesasFixas,
    resultadoOperacional,
    receitasNaoOperacionais,
    investimentos,
    resultadoLiquido,
    linhas: final,
    pct: {
      impostos: sobre(impostos),
      cmv: sobre(cmv),
      custosVenda: sobre(custosVenda),
      margemContribuicao: mcPct,
      despesasFixas: sobre(despesasFixas),
      margemOperacional: sobre(resultadoOperacional),
      margemLiquida: sobre(resultadoLiquido),
    },
    pontoEquilibrio: mcPct && mcPct > 0 ? r2(despesasFixas / mcPct) : null,
  };
}

// ------------------------------------------------------------------ Saúde

export type Nivel = "bom" | "atencao" | "critico";

/**
 * Referências usuais em food service (sobre a receita bruta). São só orientações:
 * cada negócio tem a sua realidade.
 */
export const REFERENCIAS = {
  /** CMV até 35% bom; até 40% atenção; acima, crítico. */
  cmv: { bom: 0.35, atencao: 0.4 },
  /** Margem de contribuição a partir de 50% boa; a partir de 40% atenção. */
  margemContribuicao: { bom: 0.5, atencao: 0.4 },
  /** Despesas fixas até 30% boas; até 40% atenção. */
  despesasFixas: { bom: 0.3, atencao: 0.4 },
  /** Margem operacional a partir de 10% boa; positiva = atenção; negativa = crítica. */
  margemOperacional: { bom: 0.1, atencao: 0 },
};

/** Quanto menor, melhor (CMV, despesas fixas). */
const ateLimite = (v: number, r: { bom: number; atencao: number }): Nivel =>
  v <= r.bom ? "bom" : v <= r.atencao ? "atencao" : "critico";
/** Quanto maior, melhor (margens). */
const apartir = (v: number, r: { bom: number; atencao: number }): Nivel =>
  v >= r.bom ? "bom" : v >= r.atencao ? "atencao" : "critico";

export function saude(d: Dre) {
  const p = d.pct;
  return {
    cmv: p.cmv === null ? null : ateLimite(p.cmv, REFERENCIAS.cmv),
    margemContribuicao: p.margemContribuicao === null ? null : apartir(p.margemContribuicao, REFERENCIAS.margemContribuicao),
    despesasFixas: p.despesasFixas === null ? null : ateLimite(p.despesasFixas, REFERENCIAS.despesasFixas),
    // Situação geral pelo resultado operacional (a operação se paga?).
    geral:
      p.margemOperacional === null
        ? d.despesasFixas + d.cmv + d.custosVenda > 0
          ? ("critico" as Nivel)
          : null
        : apartir(p.margemOperacional, REFERENCIAS.margemOperacional),
  };
}

// ------------------------------------------------------------------ Curva ABC dos gastos variáveis

export type ItemAbc = { nome: string; total: number; fracao: number; acumulado: number; classe: "A" | "B" | "C" };

/**
 * Curva ABC dos gastos variáveis (CMV + custos de venda), por subcategoria ou por
 * fornecedor. A enquanto o acumulado antes do item é menor que 80%; B até 95%; C o resto.
 */
export function curvaAbc(lancs: LancamentoDre[], por: "subcategoria" | "fornecedor"): ItemAbc[] {
  const variaveis = new Set<string>([...LINHAS.cmv, ...LINHAS.custosVenda]);
  const totais = new Map<string, number>();
  for (const l of lancs) {
    if (!variaveis.has(l.chave ?? CHAVE_DO_GRUPO[l.grupo])) continue;
    const nome = por === "subcategoria" ? l.subcategoria : (l.pessoa?.trim() || "Sem fornecedor");
    totais.set(nome, (totais.get(nome) ?? 0) + l.valor);
  }
  const total = [...totais.values()].reduce((s, v) => s + v, 0);
  if (total <= 0) return [];
  let antes = 0;
  return [...totais]
    .sort((a, b) => b[1] - a[1])
    .map(([nome, v]) => {
      const fracao = v / total;
      const classe = antes < 0.8 ? "A" : antes < 0.95 ? "B" : "C";
      antes += fracao;
      return { nome, total: r2(v), fracao, acumulado: antes, classe };
    });
}

// ------------------------------------------------------------------ Períodos

/** Dias entre duas datas "AAAA-MM-DD" (inclusive). */
export function diasNoPeriodo(inicio: string, fim: string) {
  return Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86_400_000) + 1;
}

const somarDias = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Período anterior para comparar: o mês (ou meses) inteiros antes, quando o período
 * é de meses completos; senão, os mesmos dias logo antes.
 */
export function periodoAnterior(inicio: string, fim: string) {
  const mesesInteiros =
    inicio.endsWith("-01") && somarDias(fim, 1).endsWith("-01");
  if (mesesInteiros) {
    const meses =
      (+fim.slice(0, 4) - +inicio.slice(0, 4)) * 12 + (+fim.slice(5, 7) - +inicio.slice(5, 7)) + 1;
    const d = new Date(Date.UTC(+inicio.slice(0, 4), +inicio.slice(5, 7) - 1 - meses, 1));
    return { inicio: d.toISOString().slice(0, 10), fim: somarDias(inicio, -1) };
  }
  const dias = diasNoPeriodo(inicio, fim);
  return { inicio: somarDias(inicio, -dias), fim: somarDias(inicio, -1) };
}
