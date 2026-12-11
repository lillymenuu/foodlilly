import "server-only";

import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  categoriasFicha,
  categoriasInsumo,
  estoqueMovimentos,
  estoqueLotes,
  fichas,
  insumos,
  negocios,
} from "@/db/schema";

import { carregarCadastros, diasAtras, listarApoio } from "../_comum/dados";
import type { Posicao, Responsavel } from "../_comum/tipos";

import {
  SAIDAS_CONSUMO,
  type ItemControle,
  type MovimentoRelatorio,
  type SaidaDia,
  type TipoSaida,
} from "./tipos";

export type DadosControle = {
  itens: ItemControle[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  negocio: string;
};

/** Teto de linhas de um relatório por período (proteção; um negócio pequeno fica bem abaixo). */
export const MAXIMO_MOVIMENTOS = 20_000;

/** Movimentos do negócio da data `inicio` até hoje (o inventário desfaz os posteriores ao fim). */
export async function carregarMovimentosDesde(
  negocioId: string,
  inicio: string,
): Promise<MovimentoRelatorio[]> {
  const linhas = await db
    .select({
      itemId: estoqueMovimentos.itemId,
      tipo: estoqueMovimentos.tipo,
      quantidade: estoqueMovimentos.quantidade,
      custoUnitario: estoqueMovimentos.custoUnitario,
      data: estoqueMovimentos.data,
      lote: estoqueLotes.lote,
      origemId: estoqueMovimentos.posicaoOrigemId,
      destinoId: estoqueMovimentos.posicaoDestinoId,
      responsaveis: estoqueMovimentos.responsaveis,
      observacao: estoqueMovimentos.observacao,
    })
    .from(estoqueMovimentos)
    .leftJoin(estoqueLotes, eq(estoqueLotes.id, estoqueMovimentos.loteId))
    .where(and(eq(estoqueMovimentos.negocioId, negocioId), gte(estoqueMovimentos.data, inicio)))
    .orderBy(asc(estoqueMovimentos.data), asc(estoqueMovimentos.criadoEm))
    .limit(MAXIMO_MOVIMENTOS);
  return linhas;
}

/**
 * Itens com cadastro nos três estoques (com ou sem saldo), cada um com as saídas
 * dos últimos 12 meses somadas por dia e tipo.
 */
export async function carregarControle(negocioId: string): Promise<DadosControle> {
  const [deInsumos, deFichas, listaInsumos, listaFichas, saidas, producoes, apoio, [negocio]] = await Promise.all([
    carregarCadastros(negocioId, "insumo"),
    carregarCadastros(negocioId, "ficha"),
    db
      .select({
        id: insumos.id,
        nome: insumos.nome,
        unidade: insumos.unidade,
        categoria: categoriasInsumo.nome,
        embalagem: categoriasInsumo.sistema,
        custo: insumos.custo,
        volume: insumos.volume,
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
    // Custo da última produção de cada ficha (referência da lista de compras sem saldo).
    db
      .selectDistinctOn([estoqueMovimentos.itemId], {
        itemId: estoqueMovimentos.itemId,
        custo: estoqueMovimentos.custoUnitario,
      })
      .from(estoqueMovimentos)
      .where(and(eq(estoqueMovimentos.negocioId, negocioId), eq(estoqueMovimentos.tipo, "producao")))
      .orderBy(estoqueMovimentos.itemId, desc(estoqueMovimentos.criadoEm)),
    listarApoio(negocioId),
    db.select({ nome: negocios.nome }).from(negocios).where(eq(negocios.id, negocioId)),
  ]);
  const ultimaProducao = new Map(producoes.map((p) => [p.itemId, p.custo]));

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
      custoReferencia: i.volume > 0 ? i.custo / i.volume : 0,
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
      custoReferencia: ultimaProducao.get(c.itemId) ?? 0,
      cadastro: c,
      saidas: saidasPorItem.get(c.itemId) ?? [],
    });
  }
  return { itens, ...apoio, negocio: negocio?.nome ?? "" };
}
