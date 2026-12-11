import "server-only";

import { and, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { estoqueItens, estoqueMovimentos, fichas, funcionarios, insumos } from "@/db/schema";

import { carregarPosicoes } from "../posicoes/dados";
import type { Transferencia } from "./tipos";

/** Quantas linhas de movimento ler (cada lote movido é uma linha). */
const LIMITE = 1000;

/** Histórico de transferências entre posições, com os itens e as posições para uma nova. */
export async function carregarTransferencias(negocioId: string) {
  const [{ posicoes, itens }, linhas, pessoas] = await Promise.all([
    carregarPosicoes(negocioId),
    db
      .select({
        itemId: estoqueMovimentos.itemId,
        quantidade: estoqueMovimentos.quantidade,
        custoUnitario: estoqueMovimentos.custoUnitario,
        data: estoqueMovimentos.data,
        criadoEm: estoqueMovimentos.criadoEm,
        origemId: estoqueMovimentos.posicaoOrigemId,
        destinoId: estoqueMovimentos.posicaoDestinoId,
        responsaveis: estoqueMovimentos.responsaveis,
        insumoNome: insumos.nome,
        insumoUnidade: insumos.unidade,
        fichaNome: fichas.nome,
        fichaTipo: fichas.tipo,
      })
      .from(estoqueMovimentos)
      .innerJoin(estoqueItens, eq(estoqueItens.id, estoqueMovimentos.itemId))
      .leftJoin(insumos, eq(insumos.id, estoqueItens.insumoId))
      .leftJoin(fichas, eq(fichas.id, estoqueItens.fichaId))
      .where(and(eq(estoqueMovimentos.negocioId, negocioId), eq(estoqueMovimentos.tipo, "transferencia")))
      .orderBy(desc(estoqueMovimentos.criadoEm))
      .limit(LIMITE),
    db
      .select({ id: funcionarios.id, nome: funcionarios.nome })
      .from(funcionarios)
      .where(eq(funcionarios.negocioId, negocioId)),
  ]);
  const nomePessoa = new Map(pessoas.map((p) => [p.id, p.nome]));

  // Uma transferência que usou vários lotes gravou uma linha por lote: junta pelo mesmo momento.
  const porChave = new Map<string, Transferencia>();
  for (const l of linhas) {
    const criadoEm = l.criadoEm.toISOString();
    const chave = [l.itemId, criadoEm, l.origemId, l.destinoId].join("|");
    const atual = porChave.get(chave);
    if (atual) {
      atual.quantidade += l.quantidade;
      atual.valor += l.quantidade * l.custoUnitario;
      continue;
    }
    porChave.set(chave, {
      id: chave,
      itemId: l.itemId,
      origem: l.insumoNome != null ? "insumo" : l.fichaTipo === "produto" ? "produto" : "preparacao",
      nome: l.insumoNome ?? l.fichaNome ?? "Item removido",
      unidade: l.insumoUnidade ?? "unidade",
      quantidade: l.quantidade,
      valor: l.quantidade * l.custoUnitario,
      data: l.data,
      criadoEm,
      origemId: l.origemId,
      destinoId: l.destinoId,
      responsaveis: l.responsaveis.flatMap((r) => nomePessoa.get(r) ?? []),
    });
  }
  return { transferencias: [...porChave.values()], posicoes, itens };
}
