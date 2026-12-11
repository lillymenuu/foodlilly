import "server-only";

import { and, eq, gte, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  categoriasFicha,
  categoriasInsumo,
  estoqueMovimentos,
  fichas,
  insumos,
} from "@/db/schema";

import { carregarCadastros, diasAtras } from "../_comum/dados";

import { SAIDAS_CONSUMO, type ItemControle, type SaidaDia, type TipoSaida } from "./tipos";

/**
 * Itens com cadastro nos três estoques (com ou sem saldo), cada um com as saídas
 * dos últimos 12 meses somadas por dia e tipo.
 */
export async function carregarControle(negocioId: string): Promise<ItemControle[]> {
  const [deInsumos, deFichas, listaInsumos, listaFichas, saidas] = await Promise.all([
    carregarCadastros(negocioId, "insumo"),
    carregarCadastros(negocioId, "ficha"),
    db
      .select({
        id: insumos.id,
        nome: insumos.nome,
        unidade: insumos.unidade,
        categoria: categoriasInsumo.nome,
        embalagem: categoriasInsumo.sistema,
      })
      .from(insumos)
      .innerJoin(categoriasInsumo, eq(categoriasInsumo.id, insumos.categoriaId))
      .where(eq(insumos.negocioId, negocioId)),
    db
      .select({ id: fichas.id, nome: fichas.nome, tipo: fichas.tipo, categoria: categoriasFicha.nome })
      .from(fichas)
      .leftJoin(categoriasFicha, eq(categoriasFicha.id, fichas.categoriaId))
      .where(eq(fichas.negocioId, negocioId)),
    db
      .select({
        itemId: estoqueMovimentos.itemId,
        data: estoqueMovimentos.data,
        tipo: estoqueMovimentos.tipo,
        quantidade: sql<string>`sum(${estoqueMovimentos.quantidade})`,
        valor: sql<string>`sum(${estoqueMovimentos.quantidade} * ${estoqueMovimentos.custoUnitario})`,
      })
      .from(estoqueMovimentos)
      .where(
        and(
          eq(estoqueMovimentos.negocioId, negocioId),
          inArray(estoqueMovimentos.tipo, [...SAIDAS_CONSUMO]),
          gte(estoqueMovimentos.data, diasAtras(365)),
        ),
      )
      .groupBy(estoqueMovimentos.itemId, estoqueMovimentos.data, estoqueMovimentos.tipo),
  ]);

  const saidasPorItem = new Map<string, SaidaDia[]>();
  for (const s of saidas) {
    const lista = saidasPorItem.get(s.itemId) ?? [];
    lista.push({
      data: s.data,
      tipo: s.tipo as TipoSaida,
      quantidade: Number(s.quantidade),
      valor: Number(s.valor),
    });
    saidasPorItem.set(s.itemId, lista);
  }

  const itens: ItemControle[] = [];
  for (const i of listaInsumos) {
    const c = deInsumos.get(i.id);
    if (!c) continue;
    itens.push({
      chave: `i:${i.id}`,
      origem: "insumo",
      nome: i.nome,
      categoria: i.categoria,
      unidade: i.unidade,
      embalagem: i.embalagem,
      cadastro: c,
      saidas: saidasPorItem.get(c.itemId) ?? [],
    });
  }
  for (const f of listaFichas) {
    const c = deFichas.get(f.id);
    if (!c) continue;
    itens.push({
      chave: `f:${f.id}`,
      origem: f.tipo === "produto" ? "produto" : "preparacao",
      nome: f.nome,
      categoria: f.categoria ?? "Sem categoria",
      unidade: "unidade",
      embalagem: false,
      cadastro: c,
      saidas: saidasPorItem.get(c.itemId) ?? [],
    });
  }
  return itens;
}
