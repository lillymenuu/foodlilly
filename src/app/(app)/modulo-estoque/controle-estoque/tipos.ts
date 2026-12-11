/**
 * Controle de estoque: indicadores, alertas, insights e Curva ABC (servidor e navegador).
 *
 * - Saídas que contam como consumo: uso (venda ou uso), perda, vencimento e o usado na produção.
 *   Ajuste de saída (correção de contagem) e transferência não contam.
 * - CMV = consumo dos ingredientes; embalagens (categoria de sistema) são Não-CMV.
 *   Preparações e produtos mostram só o custo das saídas (o custo dos insumos já entrou ao produzir).
 * - Giro = consumo do período levado a 12 meses ÷ valor atual em estoque.
 * - Cobertura = valor atual ÷ consumo médio por dia do período.
 * - Saúde = itens acima do ponto de pedido ÷ itens com limites definidos.
 * - Curva ABC pelo valor consumido no período: A até 80% acumulado, B até 95%, C o resto.
 */
import {
  diasAte,
  hojeBr,
  situacaoDe,
  situacaoFicha,
  type CadastroEstoque,
  type Situacao,
  type TipoMovimento,
  type Unidade,
} from "../_comum/tipos";
import type { Origem } from "../posicoes/tipos";

export const SAIDAS_CONSUMO = ["uso", "perda", "vencimento", "consumo_producao"] as const;
export type TipoSaida = (typeof SAIDAS_CONSUMO)[number];

export const PERIODOS = [
  { dias: 30, rotulo: "30 dias" },
  { dias: 90, rotulo: "90 dias" },
  { dias: 365, rotulo: "12 meses" },
] as const;
export type DiasPeriodo = (typeof PERIODOS)[number]["dias"];

/** Saídas de um item num dia, por tipo. */
export type SaidaDia = { data: string; tipo: TipoSaida; quantidade: number; valor: number };

/** Item com cadastro no estoque (com ou sem saldo). */
export type ItemControle = {
  chave: string;
  origem: Origem;
  nome: string;
  categoria: string;
  unidade: Unidade;
  /** Insumo de categoria de sistema (embalagem): fora do CMV. */
  embalagem: boolean;
  /** Custo de 1 unidade sem saldo: preço do insumo no Precificar ou custo da última produção. */
  custoReferencia: number;
  cadastro: CadastroEstoque;
  /** Saídas dos últimos 12 meses. */
  saidas: SaidaDia[];
};

/** Movimento de estoque para os relatórios por período. */
export type MovimentoRelatorio = {
  itemId: string;
  tipo: TipoMovimento;
  quantidade: number;
  custoUnitario: number;
  data: string;
  lote: string | null;
  origemId: string | null;
  destinoId: string | null;
  responsaveis: string[];
  observacao: string | null;
};

export type ClasseAbc = "A" | "B" | "C";
export const LIMITE_A = 0.8;
export const LIMITE_B = 0.95;

export type LinhaAbc = {
  item: ItemControle;
  quantidade: number;
  valor: number;
  /** Fração do consumo total. */
  parte: number;
  acumulado: number;
  classe: ClasseAbc;
};

export type LoteAlerta = {
  item: ItemControle;
  lote: string | null;
  validade: string;
  quantidade: number;
  dias: number;
};

export type Controle = {
  itens: ItemControle[];
  comSaldo: number;
  categorias: number;
  valor: number;
  consumo: number;
  /** Só insumos: consumo dos ingredientes e das embalagens. */
  cmv: number;
  naoCmv: number;
  perdas: number;
  giro: number | null;
  coberturaDias: number | null;
  saude: { adequados: number; comLimites: number; fracao: number | null };
  paraRepor: { item: ItemControle; situacao: Situacao }[];
  vencidos: LoteAlerta[];
  vencendo: LoteAlerta[];
  custoZerado: ItemControle[];
  parados: ItemControle[];
  maisValioso: ItemControle | null;
  maisConsumido: LinhaAbc | null;
  abc: LinhaAbc[];
  resumoAbc: Record<ClasseAbc, { itens: number; valor: number; parte: number }>;
};

export const DIAS_VENCENDO = 7;

/** Situação do item conforme o estoque (insumo ou ficha). */
export const situacaoItem = (i: ItemControle): Situacao =>
  i.origem === "insumo" ? situacaoDe(i.cadastro) : situacaoFicha(i.cadastro);

/** Primeiro dia do período ("AAAA-MM-DD"), contando hoje. */
export function inicioPeriodo(dias: number, hoje = hojeBr()) {
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (dias - 1));
  return d.toISOString().slice(0, 10);
}

export function calcularControle(itens: ItemControle[], dias: number, hoje = hojeBr()): Controle {
  const inicio = inicioPeriodo(dias, hoje);
  const doPeriodo = (i: ItemControle) => i.saidas.filter((s) => s.data >= inicio && s.data <= hoje);

  let consumo = 0;
  let cmv = 0;
  let naoCmv = 0;
  let perdas = 0;
  const consumoPorItem: { item: ItemControle; quantidade: number; valor: number }[] = [];
  for (const item of itens) {
    let q = 0;
    let v = 0;
    for (const s of doPeriodo(item)) {
      q += s.quantidade;
      v += s.valor;
      if (s.tipo === "perda" || s.tipo === "vencimento") perdas += s.valor;
    }
    consumo += v;
    if (item.origem === "insumo") {
      if (item.embalagem) naoCmv += v;
      else cmv += v;
    }
    consumoPorItem.push({ item, quantidade: q, valor: v });
  }

  const valor = itens.reduce((s, i) => s + i.cadastro.valor, 0);
  const consumoDia = consumo / dias;
  const giro = valor > 0 ? (consumoDia * 365) / valor : null;
  const coberturaDias = consumoDia > 0 ? valor / consumoDia : null;

  // Saúde: só itens com mínimo ou ponto de pedido (sem limites não há como julgar).
  let adequados = 0;
  let comLimites = 0;
  const paraRepor: Controle["paraRepor"] = [];
  for (const item of itens) {
    const situacao = situacaoItem(item);
    const temLimites = item.cadastro.minimo != null || item.cadastro.pontoPedido != null;
    if (temLimites) {
      comLimites++;
      if (situacao === "adequado") adequados++;
    }
    if (situacao === "critico" || situacao === "atencao") paraRepor.push({ item, situacao });
  }
  paraRepor.sort(
    (a, b) =>
      (a.situacao === "critico" ? 0 : 1) - (b.situacao === "critico" ? 0 : 1) ||
      a.item.nome.localeCompare(b.item.nome, "pt-BR"),
  );

  const vencidos: LoteAlerta[] = [];
  const vencendo: LoteAlerta[] = [];
  for (const item of itens) {
    for (const l of item.cadastro.lotes) {
      if (!l.validade || l.quantidade <= 0) continue;
      const d = diasAte(l.validade, hoje);
      const alerta = { item, lote: l.lote, validade: l.validade, quantidade: l.quantidade, dias: d };
      if (d < 0) vencidos.push(alerta);
      else if (d <= DIAS_VENCENDO) vencendo.push(alerta);
    }
  }
  vencidos.sort((a, b) => a.dias - b.dias);
  vencendo.sort((a, b) => a.dias - b.dias);

  const comSaldo = itens.filter((i) => i.cadastro.quantidade > 0);
  const custoZerado = comSaldo.filter((i) => i.cadastro.valor <= 0);
  const parados = comSaldo.filter((i) => doPeriodo(i).length === 0);
  const maisValioso = comSaldo.reduce<ItemControle | null>(
    (m, i) => (i.cadastro.valor > 0 && (!m || i.cadastro.valor > m.cadastro.valor) ? i : m),
    null,
  );

  const abc = curvaAbc(consumoPorItem);
  const resumoAbc: Controle["resumoAbc"] = {
    A: { itens: 0, valor: 0, parte: 0 },
    B: { itens: 0, valor: 0, parte: 0 },
    C: { itens: 0, valor: 0, parte: 0 },
  };
  for (const l of abc) {
    resumoAbc[l.classe].itens++;
    resumoAbc[l.classe].valor += l.valor;
    resumoAbc[l.classe].parte += l.parte;
  }

  return {
    itens,
    comSaldo: comSaldo.length,
    categorias: new Set(itens.map((i) => i.categoria)).size,
    valor,
    consumo,
    cmv,
    naoCmv,
    perdas,
    giro,
    coberturaDias,
    saude: { adequados, comLimites, fracao: comLimites > 0 ? adequados / comLimites : null },
    paraRepor,
    vencidos,
    vencendo,
    custoZerado,
    parados,
    maisValioso,
    maisConsumido: abc[0] ?? null,
    abc,
    resumoAbc,
  };
}

/**
 * Curva ABC: ordena pelo valor consumido (maior primeiro). Um item é A enquanto o acumulado
 * *antes* dele ainda não chegou a 80% (assim o item que cruza a linha fica em A), B até 95%.
 * Itens sem consumo ficam de fora.
 */
export function curvaAbc(
  consumo: { item: ItemControle; quantidade: number; valor: number }[],
): LinhaAbc[] {
  const lista = consumo
    .filter((c) => c.valor > 0)
    .sort((a, b) => b.valor - a.valor || a.item.nome.localeCompare(b.item.nome, "pt-BR"));
  const total = lista.reduce((s, c) => s + c.valor, 0);
  let acumulado = 0;
  return lista.map((c) => {
    const antes = acumulado;
    const parte = c.valor / total;
    acumulado += parte;
    const classe: ClasseAbc = antes < LIMITE_A ? "A" : antes < LIMITE_B ? "B" : "C";
    return { ...c, parte, acumulado: Math.min(acumulado, 1), classe };
  });
}

export const CLASSES_ABC: { classe: ClasseAbc; rotulo: string; dica: string; cor: string }[] = [
  { classe: "A", rotulo: "Classe A", dica: "Até 80% do consumo: controle rigoroso", cor: "bg-primary" },
  { classe: "B", rotulo: "Classe B", dica: "De 80% a 95%: controle regular", cor: "bg-primary/55" },
  { classe: "C", rotulo: "Classe C", dica: "Os últimos 5%: controle simples", cor: "bg-primary/25" },
];
