import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categoriasFicha, categoriasInsumo, fichas, insumos } from "@/db/schema";

import { carregarCadastros, listarApoio } from "../_comum/dados";
import type { Posicao } from "../_comum/tipos";

import type { ItemPosicionado } from "./tipos";

/** Posições do negócio e os itens com saldo dos três estoques (insumos, preparações, produtos). */
export async function carregarPosicoes(negocioId: string): Promise<{
  posicoes: Posicao[];
  itens: ItemPosicionado[];
}> {
  const [deInsumos, deFichas, listaInsumos, listaFichas, apoio] = await Promise.all([
    carregarCadastros(negocioId, "insumo"),
    carregarCadastros(negocioId, "ficha"),
    db
      .select({
        id: insumos.id,
        nome: insumos.nome,
        unidade: insumos.unidade,
        categoria: categoriasInsumo.nome,
      })
      .from(insumos)
      .innerJoin(categoriasInsumo, eq(categoriasInsumo.id, insumos.categoriaId))
      .where(eq(insumos.negocioId, negocioId)),
    db
      .select({ id: fichas.id, nome: fichas.nome, tipo: fichas.tipo, categoria: categoriasFicha.nome })
      .from(fichas)
      .leftJoin(categoriasFicha, eq(categoriasFicha.id, fichas.categoriaId))
      .where(eq(fichas.negocioId, negocioId)),
    listarApoio(negocioId),
  ]);

  const itens: ItemPosicionado[] = [];
  for (const i of listaInsumos) {
    const c = deInsumos.get(i.id);
    if (c && c.quantidade > 0)
      itens.push({ chave: `i:${i.id}`, origem: "insumo", nome: i.nome, categoria: i.categoria, unidade: i.unidade, cadastro: c });
  }
  for (const f of listaFichas) {
    const c = deFichas.get(f.id);
    if (c && c.quantidade > 0)
      itens.push({
        chave: `f:${f.id}`,
        origem: f.tipo === "produto" ? "produto" : "preparacao",
        nome: f.nome,
        categoria: f.categoria ?? "Sem categoria",
        unidade: "unidade",
        cadastro: c,
      });
  }
  return { posicoes: apoio.posicoes, itens };
}
