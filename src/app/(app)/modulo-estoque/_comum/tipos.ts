/**
 * Estoque de insumos: tipos e regras (servidor e navegador).
 *
 * - Saldo = soma dos lotes; valor = Σ quantidade × custo do lote; custo médio = valor ÷ saldo.
 * - Situação: sem saldo ou até o mínimo = Crítico; até o ponto de pedido = Atenção; acima = Adequado.
 * - Nível (%) = saldo ÷ ponto de pedido (ou ÷ mínimo, se não houver ponto de pedido).
 * - Mínimo automático: consumo (uso, perda, vencimento e, nos insumos, o usado nas produções)
 *   dos últimos 30 dias ÷ 30 = média por dia;
 *   mínimo = 7 dias de consumo, ponto de pedido = 14 dias.
 */
import type { MODOS_MINIMO, TIPOS_MOVIMENTO, UNIDADES } from "@/db/schema";

export type Unidade = (typeof UNIDADES)[number];
export type ModoMinimo = (typeof MODOS_MINIMO)[number];
export type TipoMovimento = (typeof TIPOS_MOVIMENTO)[number];

export const DIAS_CONSUMO = 30;
export const DIAS_MINIMO = 7;
export const DIAS_PEDIDO = 14;

export type Posicao = { id: string; nome: string };
export type Responsavel = { id: string; nome: string };

export type Lote = {
  id: string;
  lote: string | null;
  validade: string | null;
  posicaoId: string | null;
  quantidade: number;
  custoUnitario: number;
  entradaEm: string;
};

export type CadastroEstoque = {
  itemId: string;
  posicaoId: string | null;
  minimoModo: ModoMinimo;
  /** Valores digitados (modo manual). */
  minimoManual: number | null;
  pedidoManual: number | null;
  /** Valores em uso (manual ou calculados). */
  minimo: number | null;
  pontoPedido: number | null;
  /** Consumo médio por dia nos últimos 30 dias. */
  consumoDia: number;
  quantidade: number;
  valor: number;
  lotes: Lote[];
};

/** Um insumo do Precificar, com ou sem cadastro no estoque. */
export type ItemEstoque = {
  insumoId: string;
  nome: string;
  categoria: string;
  unidade: Unidade;
  /** Preço pago por unidade (g, ml, un.) no cadastro do insumo. */
  custoReferencia: number;
  cadastro: CadastroEstoque | null;
};

export type Situacao =
  | "critico"
  | "atencao"
  | "adequado"
  /** Preparações: zerada (normal, é só produzir). */
  | "sem_estoque"
  /** Preparações: com saldo, mas sem mínimo definido. */
  | "sem_minimo";

export const SITUACOES: Record<
  Situacao,
  { rotulo: string; selo: string; barra: string; texto: string; borda: string }
> = {
  critico: {
    rotulo: "Crítico",
    selo: "bg-destructive/10 text-destructive",
    barra: "bg-destructive",
    texto: "text-destructive",
    borda: "border-l-destructive",
  },
  atencao: {
    rotulo: "Atenção",
    selo: "bg-highlight-soft text-highlight-foreground",
    barra: "bg-highlight",
    texto: "text-amber-700",
    borda: "border-l-highlight",
  },
  adequado: {
    rotulo: "Adequado",
    selo: "bg-success/10 text-success",
    barra: "bg-success",
    texto: "text-success",
    borda: "border-l-success",
  },
  sem_estoque: {
    rotulo: "Sem estoque",
    selo: "bg-muted text-muted-foreground",
    barra: "bg-muted-foreground",
    texto: "text-muted-foreground",
    borda: "border-l-border",
  },
  sem_minimo: {
    rotulo: "Mínimo não definido",
    selo: "bg-primary-soft text-primary",
    barra: "bg-primary",
    texto: "text-primary",
    borda: "border-l-primary",
  },
};

export function situacaoDe(c: CadastroEstoque): Situacao {
  if (c.quantidade <= 0) return "critico";
  if (c.minimo != null && c.quantidade <= c.minimo) return "critico";
  if (c.pontoPedido != null && c.quantidade <= c.pontoPedido) return "atencao";
  return "adequado";
}

/** Preparação: zerada = Sem estoque; sem limites = Mínimo não definido; senão como o insumo. */
export function situacaoFicha(c: CadastroEstoque | null): Situacao {
  if (!c || c.quantidade <= 0) return "sem_estoque";
  if (c.minimo == null && c.pontoPedido == null) return "sem_minimo";
  return situacaoDe(c);
}

/** Item com saldo, no formato que os modais de baixa, transferência e detalhes usam. */
export type ItemComEstoque = {
  nome: string;
  categoria: string;
  unidade: Unidade;
  cadastro: CadastroEstoque;
};

/** Massa, recheio ou produto (ficha do Precificar) no estoque. Conta em unidades (rendimento). */
export type FichaEstoque = {
  fichaId: string;
  nome: string;
  categoria: string;
  tipo: "massa" | "recheio" | "produto";
  unidade: "unidade";
  /** Peso de 1 unidade (peso total ÷ rendimento); null sem peso total. */
  gramasPorUnidade: number | null;
  /** Custo atual de 1 unidade (custo por porção da ficha). */
  custoUnitario: number;
  /** Ingredientes, embalagens, receitas e produtos vinculados da ficha (baixados ao produzir). */
  insumosNaFicha: number;
  cadastro: CadastroEstoque | null;
};

/** Unidade em que a quantidade é digitada (preparações com peso aceitam g e kg). */
export type UnidadeDigitada = "un" | "g" | "kg";

/** Quantidade digitada -> unidades da preparação. */
export function paraUnidades(q: number, u: UnidadeDigitada, gramasPorUnidade: number | null) {
  if (u === "un" || !gramasPorUnidade) return q;
  return (u === "kg" ? q * 1000 : q) / gramasPorUnidade;
}

/** Saldo ÷ ponto de pedido (ou mínimo); null sem referência. */
export function nivelDe(c: CadastroEstoque) {
  const base = c.pontoPedido ?? c.minimo;
  return base && base > 0 ? c.quantidade / base : null;
}

/** Mínimo e ponto de pedido em uso (manual ou pelo consumo). */
export function limitesDe(
  modo: ModoMinimo,
  minimoManual: number | null,
  pedidoManual: number | null,
  consumoDia: number,
) {
  if (modo === "manual") return { minimo: minimoManual, pontoPedido: pedidoManual };
  if (consumoDia <= 0) return { minimo: null, pontoPedido: null };
  const arred = (n: number) => Math.round(n * 1000) / 1000;
  return {
    minimo: arred(consumoDia * DIAS_MINIMO),
    pontoPedido: arred(consumoDia * DIAS_PEDIDO),
  };
}

export const ENTRADAS: { valor: TipoMovimento; rotulo: string }[] = [
  { valor: "compra", rotulo: "Compra (entra no custo médio)" },
  { valor: "ajuste_entrada", rotulo: "Ajuste de estoque (correção de contagem)" },
];
/** Estoque de fichas: preparações (massas e recheios) ou produtos. */
export type AlvoFicha = "preparacao" | "produto";

export const CONSUMOS_PRODUTO: { valor: TipoMovimento; rotulo: string }[] = [
  { valor: "uso", rotulo: "Saída (venda ou uso normal)" },
  { valor: "perda", rotulo: "Perda ou dano" },
  { valor: "vencimento", rotulo: "Vencimento" },
  { valor: "ajuste_saida", rotulo: "Ajuste de estoque (correção de contagem)" },
];
export const CONSUMOS: { valor: TipoMovimento; rotulo: string }[] = [
  { valor: "uso", rotulo: "Consumo (uso em produtos ou venda)" },
  { valor: "perda", rotulo: "Perda ou desperdício" },
  { valor: "vencimento", rotulo: "Vencimento" },
  { valor: "ajuste_saida", rotulo: "Ajuste de estoque (correção de contagem)" },
];
export const BAIXAS: { valor: TipoMovimento; rotulo: string }[] = [
  { valor: "uso", rotulo: "Saída (uso normal)" },
  { valor: "perda", rotulo: "Perda ou desperdício" },
  { valor: "vencimento", rotulo: "Vencimento" },
  { valor: "ajuste_saida", rotulo: "Ajuste de estoque (correção de contagem)" },
];

export const ROTULO_MOVIMENTO: Record<TipoMovimento, string> = {
  compra: "Compra",
  ajuste_entrada: "Ajuste (entrada)",
  uso: "Saída",
  perda: "Perda",
  vencimento: "Vencimento",
  ajuste_saida: "Ajuste (saída)",
  transferencia: "Transferência",
  producao: "Produção",
  consumo_producao: "Usado na produção",
};

export const ehEntrada = (t: TipoMovimento) =>
  t === "compra" || t === "ajuste_entrada" || t === "producao";

const UNIDADE_LONGA: Record<Unidade, [string, string]> = {
  unidade: ["Unidade", "Unidades"],
  g: ["Grama", "Gramas"],
  kg: ["Quilo", "Quilos"],
  ml: ["Mililitro", "Mililitros"],
  l: ["Litro", "Litros"],
  cm: ["Centímetro", "Centímetros"],
  m: ["Metro", "Metros"],
};

/** "Gramas", "Unidade"... (para baixo do número grande). */
export const nomeUnidade = (u: Unidade, quantidade: number) =>
  UNIDADE_LONGA[u][Math.abs(quantidade) === 1 ? 0 : 1];

/** "un." para unidade; o resto como está. */
export const unidadeCurta = (u: Unidade) => (u === "unidade" ? "un." : u);

/** 1234.5 -> "1.234,5" (até 3 casas). */
export const formatarQtd = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/** Custo unitário com até 6 casas: "R$ 0,045678". */
export const formatarCustoUnitario = (n: number) =>
  `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;

/** "2026-12-10" no fuso de Brasília. */
export const hojeBr = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );

/** "2026-12-10" -> "10/12/2026". */
export const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/** Dias até a data (negativo = já passou). */
export function diasAte(iso: string, hoje = hojeBr()) {
  const ms = Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Lote que vence primeiro (só os com validade). */
export function proximaValidade(lotes: Lote[]) {
  return lotes
    .map((l) => l.validade)
    .filter((v): v is string => Boolean(v))
    .sort()[0];
}
