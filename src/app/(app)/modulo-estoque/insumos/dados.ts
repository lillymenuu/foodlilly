import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categoriasInsumo, insumos } from "@/db/schema";

import { carregarCadastros, listarApoio } from "../_comum/dados";
import type { ItemEstoque, Posicao, Responsavel } from "../_comum/tipos";

export async function carregarEstoqueInsumos(negocioId: string): Promise<{
  itens: ItemEstoque[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
}> {
  const [linhasInsumos, cadastros, apoio] = await Promise.all([
    db
      .select({
        id: insumos.id,
        nome: insumos.nome,
        unidade: insumos.unidade,
        volume: insumos.volume,
        custo: insumos.custo,
        categoria: categoriasInsumo.nome,
      })
      .from(insumos)
      .innerJoin(categoriasInsumo, eq(categoriasInsumo.id, insumos.categoriaId))
      .where(eq(insumos.negocioId, negocioId)),
    carregarCadastros(negocioId, "insumo"),
    listarApoio(negocioId),
  ]);

  const itens: ItemEstoque[] = linhasInsumos.map((i) => ({
    insumoId: i.id,
    nome: i.nome,
    categoria: i.categoria,
    unidade: i.unidade,
    custoReferencia: i.volume > 0 ? i.custo / i.volume : 0,
    cadastro: cadastros.get(i.id) ?? null,
  }));
  return { itens, ...apoio };
}
