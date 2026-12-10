import "server-only";

import { and, asc, eq, gt, gte, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  categoriasInsumo,
  estoqueItens,
  estoqueLotes,
  estoqueMovimentos,
  funcionarios,
  insumos,
  posicoesEstoque,
} from "@/db/schema";

import {
  DIAS_CONSUMO,
  hojeBr,
  limitesDe,
  type ItemEstoque,
  type Lote,
  type Posicao,
  type Responsavel,
} from "./tipos";

/** Data de N dias atrás ("AAAA-MM-DD"). */
function diasAtras(n: number) {
  const d = new Date(`${hojeBr()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export async function carregarEstoqueInsumos(negocioId: string): Promise<{
  itens: ItemEstoque[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
}> {
  const [linhasInsumos, cadastros, lotes, consumo, posicoes, pessoas] =
    await Promise.all([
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
      db.select().from(estoqueItens).where(eq(estoqueItens.negocioId, negocioId)),
      db
        .select()
        .from(estoqueLotes)
        .where(
          and(eq(estoqueLotes.negocioId, negocioId), gt(estoqueLotes.quantidade, 0)),
        )
        .orderBy(asc(estoqueLotes.entradaEm), asc(estoqueLotes.criadoEm)),
      db
        .select({
          itemId: estoqueMovimentos.itemId,
          total: sql<string>`sum(${estoqueMovimentos.quantidade})`,
        })
        .from(estoqueMovimentos)
        .where(
          and(
            eq(estoqueMovimentos.negocioId, negocioId),
            inArray(estoqueMovimentos.tipo, ["uso", "perda", "vencimento"]),
            gte(estoqueMovimentos.data, diasAtras(DIAS_CONSUMO)),
          ),
        )
        .groupBy(estoqueMovimentos.itemId),
      db
        .select({ id: posicoesEstoque.id, nome: posicoesEstoque.nome })
        .from(posicoesEstoque)
        .where(eq(posicoesEstoque.negocioId, negocioId))
        .orderBy(asc(posicoesEstoque.nome)),
      db
        .select({ id: funcionarios.id, nome: funcionarios.nome })
        .from(funcionarios)
        .where(eq(funcionarios.negocioId, negocioId))
        .orderBy(asc(funcionarios.nome)),
    ]);

  const lotesPorItem = new Map<string, Lote[]>();
  for (const l of lotes) {
    lotesPorItem.set(l.itemId, [
      ...(lotesPorItem.get(l.itemId) ?? []),
      {
        id: l.id,
        lote: l.lote,
        validade: l.validade,
        posicaoId: l.posicaoId,
        quantidade: l.quantidade,
        custoUnitario: l.custoUnitario,
        entradaEm: l.entradaEm,
      },
    ]);
  }
  const consumoPorItem = new Map(
    consumo.map((c) => [c.itemId, Number(c.total) / DIAS_CONSUMO]),
  );
  const cadastroPorInsumo = new Map(cadastros.map((c) => [c.insumoId, c]));

  const itens: ItemEstoque[] = linhasInsumos.map((i) => {
    const c = cadastroPorInsumo.get(i.id);
    const base = {
      insumoId: i.id,
      nome: i.nome,
      categoria: i.categoria,
      unidade: i.unidade,
      custoReferencia: i.volume > 0 ? i.custo / i.volume : 0,
    };
    if (!c) return { ...base, cadastro: null };
    const lotesItem = lotesPorItem.get(c.id) ?? [];
    const consumoDia = consumoPorItem.get(c.id) ?? 0;
    return {
      ...base,
      cadastro: {
        itemId: c.id,
        posicaoId: c.posicaoId,
        minimoModo: c.minimoModo,
        minimoManual: c.estoqueMinimo,
        pedidoManual: c.pontoPedido,
        ...limitesDe(c.minimoModo, c.estoqueMinimo, c.pontoPedido, consumoDia),
        consumoDia,
        quantidade: lotesItem.reduce((s, l) => s + l.quantidade, 0),
        valor: lotesItem.reduce((s, l) => s + l.quantidade * l.custoUnitario, 0),
        lotes: lotesItem,
      },
    };
  });

  return { itens, posicoes, responsaveis: pessoas };
}
