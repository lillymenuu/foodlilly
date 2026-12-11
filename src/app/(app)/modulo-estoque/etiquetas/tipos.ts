import type { ConfigEtiquetas, Conservacao } from "@/lib/etiquetas";

import type { Posicao } from "../_comum/tipos";

export type TipoFicha = "massa" | "recheio" | "produto";

export const ROTULO_FICHA: Record<TipoFicha, string> = {
  produto: "Produto",
  massa: "Massa",
  recheio: "Recheio",
};

/** Produto com prazos de validade (horas) por conservação. */
export type ProdutoEtiqueta = {
  id: string;
  fichaId: string | null;
  /** Tipo da ficha do Precificar (null = cadastrado só aqui). */
  origem: TipoFicha | null;
  nome: string;
  conservacao: Conservacao;
  prazos: Record<Conservacao, number | null>;
  instrucao: string | null;
};

export type FichaImportar = { id: string; nome: string; tipo: TipoFicha; categoria: string | null };

export type EtiquetaEmitida = {
  id: string;
  produtoId: string | null;
  nome: string;
  conservacao: Conservacao;
  manipuladoEm: string;
  validadeEm: string;
  responsavel: string;
  lote: string | null;
  quantidade: string | null;
  instrucao: string | null;
  copias: number;
  criadoEm: string;
};

export type DadosEtiquetas = {
  produtos: ProdutoEtiqueta[];
  fichas: FichaImportar[];
  historico: EtiquetaEmitida[];
  posicoes: Posicao[];
  responsaveis: string[];
  config: ConfigEtiquetas;
  negocio: string;
};

/** Sem prazo para a conservação mais comum do produto. */
export const semPrazo = (p: ProdutoEtiqueta) => p.prazos[p.conservacao] == null;

export type SituacaoValidade = "valida" | "hoje" | "vencida";

export const SITUACAO_VALIDADE: Record<SituacaoValidade, { rotulo: string; classe: string }> = {
  valida: { rotulo: "Válida", classe: "bg-success/10 text-success" },
  hoje: { rotulo: "Vence hoje", classe: "bg-highlight-soft text-highlight-foreground" },
  vencida: { rotulo: "Vencida", classe: "bg-destructive/10 text-destructive" },
};

const diaBr = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Vencida (já passou), vence hoje (no dia de Brasília) ou válida. */
export function situacaoValidade(validade: Date, agora = new Date()): SituacaoValidade {
  if (validade.getTime() <= agora.getTime()) return "vencida";
  return diaBr(validade) === diaBr(agora) ? "hoje" : "valida";
}

/** Endereço do QR de rastreio de uma etiqueta impressa. */
export const caminhoRastreio = (id: string) => `/modulo-estoque/etiquetas/e/${id}`;
