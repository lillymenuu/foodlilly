import type { GrupoFinanceiro } from "../contas/catalogo-categorias";
import type { FormaPagamento } from "../gastos-recebimentos/tipos";

/** Caixa = só o que foi pago/recebido; competência = pela data, pago ou a pagar. */
export type Regime = "caixa" | "competencia";

/** Lançamento como as telas de análise (DRE, Gráficos e relatórios) usam. */
export type LancamentoAnalise = {
  id: string;
  contaId: string;
  data: string;
  grupo: GrupoFinanceiro;
  /** Chave da categoria principal (catálogo). */
  chave: string | null;
  /** Nome da categoria principal e da subcategoria. */
  principal: string;
  subcategoria: string;
  descricao: string | null;
  pessoa: string | null;
  formaPagamento: FormaPagamento | null;
  valor: number;
  pago: boolean;
};

export function filtrarRegime<T extends { pago: boolean }>(lancs: T[], regime: Regime) {
  return regime === "caixa" ? lancs.filter((l) => l.pago) : lancs;
}
