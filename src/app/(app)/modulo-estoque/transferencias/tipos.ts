import type { Unidade } from "../_comum/tipos";
import type { Origem } from "../posicoes/tipos";

/** Uma transferência do histórico (os lotes movidos juntos já somados). */
export type Transferencia = {
  id: string;
  itemId: string;
  origem: Origem;
  nome: string;
  unidade: Unidade;
  quantidade: number;
  valor: number;
  /** Data informada ("AAAA-MM-DD"). */
  data: string;
  /** Quando foi registrada (ISO). */
  criadoEm: string;
  /** null = "Sem posição". */
  origemId: string | null;
  destinoId: string | null;
  responsaveis: string[];
};
