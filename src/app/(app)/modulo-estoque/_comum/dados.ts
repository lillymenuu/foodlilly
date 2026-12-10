import "server-only";

import { and, asc, eq, gt, gte, inArray, isNotNull, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  estoqueItens,
  estoqueLotes,
  estoqueMovimentos,
  funcionarios,
  posicoesEstoque,
} from "@/db/schema";

import {
  DIAS_CONSUMO,
  hojeBr,
  limitesDe,
  type CadastroEstoque,
  type Lote,
  type Posicao,
  type Responsavel,
} from "./tipos";

/** Data de N dias atrás ("AAAA-MM-DD"). */
export function diasAtras(n: number) {
  const d = new Date(`${hojeBr()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/**
 * Cadastros do estoque do negócio, por id do insumo ou da ficha, com lotes, saldo,
 * valor e limites (o automático pelo consumo dos últimos 30 dias).
 * Consumo de insumo inclui o que as produções usaram; de preparação, as saídas.
 */
export async function carregarCadastros(
  negocioId: string,
  alvo: "insumo" | "ficha",
): Promise<Map<string, CadastroEstoque>> {
  const coluna = alvo === "insumo" ? estoqueItens.insumoId : estoqueItens.fichaId;
  const [cadastros, lotes, consumo] = await Promise.all([
    db
      .select()
      .from(estoqueItens)
      .where(and(eq(estoqueItens.negocioId, negocioId), isNotNull(coluna))),
    db
      .select()
      .from(estoqueLotes)
      .where(and(eq(estoqueLotes.negocioId, negocioId), gt(estoqueLotes.quantidade, 0)))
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
          inArray(estoqueMovimentos.tipo, ["uso", "perda", "vencimento", "consumo_producao"]),
          gte(estoqueMovimentos.data, diasAtras(DIAS_CONSUMO)),
        ),
      )
      .groupBy(estoqueMovimentos.itemId),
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
  const consumoPorItem = new Map(consumo.map((c) => [c.itemId, Number(c.total) / DIAS_CONSUMO]));

  const resultado = new Map<string, CadastroEstoque>();
  for (const c of cadastros) {
    const chave = alvo === "insumo" ? c.insumoId : c.fichaId;
    if (!chave) continue;
    const lotesItem = lotesPorItem.get(c.id) ?? [];
    const consumoDia = consumoPorItem.get(c.id) ?? 0;
    resultado.set(chave, {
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
    });
  }
  return resultado;
}

export async function listarApoio(
  negocioId: string,
): Promise<{ posicoes: Posicao[]; responsaveis: Responsavel[] }> {
  const [posicoes, responsaveis] = await Promise.all([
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
  return { posicoes, responsaveis };
}
