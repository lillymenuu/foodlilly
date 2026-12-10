import type { ItemComEstoque, Posicao } from "../_comum/tipos";

/** De qual estoque o item vem (a ordem é a da legenda e das cores --serie-1..3). */
export type Origem = "insumo" | "produto" | "preparacao";

export const ORIGENS: { valor: Origem; rotulo: string; plural: string; cor: string; href: string }[] = [
  { valor: "insumo", rotulo: "Insumo", plural: "Insumos", cor: "bg-serie-1", href: "/modulo-estoque/insumos" },
  { valor: "produto", rotulo: "Produto", plural: "Produtos", cor: "bg-serie-2", href: "/modulo-estoque/produtos" },
  { valor: "preparacao", rotulo: "Preparação", plural: "Preparações", cor: "bg-serie-3", href: "/modulo-estoque/preparacoes" },
];

/** Item com saldo em algum dos estoques. */
export type ItemPosicionado = ItemComEstoque & { chave: string; origem: Origem };

/** Saldo do item numa posição (null = sem posição). */
export function saldoNa(item: ItemPosicionado, posicaoId: string | null) {
  return item.cadastro.lotes
    .filter((l) => l.posicaoId === posicaoId)
    .reduce((s, l) => s + l.quantidade, 0);
}

/** Valor (saldo × custo) do item numa posição. */
export function valorNa(item: ItemPosicionado, posicaoId: string | null) {
  return item.cadastro.lotes
    .filter((l) => l.posicaoId === posicaoId)
    .reduce((s, l) => s + l.quantidade * l.custoUnitario, 0);
}

export const temSemPosicao = (i: ItemPosicionado) => saldoNa(i, null) > 0;

/** Itens com algum saldo na posição. */
export const itensNa = (itens: ItemPosicionado[], p: Posicao) => itens.filter((i) => saldoNa(i, p.id) > 0);
