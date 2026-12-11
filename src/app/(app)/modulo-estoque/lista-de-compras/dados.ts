import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categoriasFicha, categoriasInsumo, fichas, insumos, listaComprasItens, negocios } from "@/db/schema";

import { carregarCadastros, listarApoio } from "../_comum/dados";
import type { Posicao, Responsavel } from "../_comum/tipos";

import { paraProduzir, type EscolhaLista, type FichaProduzir, type InsumoCompra } from "./tipos";

export type DadosLista = {
  insumos: InsumoCompra[];
  escolhas: EscolhaLista[];
  produzir: FichaProduzir[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  negocio: string;
};

/** Insumos com o estoque, as escolhas gravadas da lista e as fichas abaixo do mínimo. */
export async function carregarListaCompras(negocioId: string): Promise<DadosLista> {
  const [linhas, cadastros, deFichas, listaFichas, escolhas, apoio, [negocio]] = await Promise.all([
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
    carregarCadastros(negocioId, "ficha"),
    db
      .select({ id: fichas.id, nome: fichas.nome, tipo: fichas.tipo, categoria: categoriasFicha.nome })
      .from(fichas)
      .leftJoin(categoriasFicha, eq(categoriasFicha.id, fichas.categoriaId))
      .where(eq(fichas.negocioId, negocioId)),
    db
      .select({
        id: listaComprasItens.id,
        insumoId: listaComprasItens.insumoId,
        nome: listaComprasItens.nome,
        detalhe: listaComprasItens.detalhe,
        embalagens: listaComprasItens.embalagens,
        comprado: listaComprasItens.comprado,
        removido: listaComprasItens.removido,
        incluido: listaComprasItens.incluido,
      })
      .from(listaComprasItens)
      .where(eq(listaComprasItens.negocioId, negocioId))
      .orderBy(listaComprasItens.criadoEm),
    listarApoio(negocioId),
    db.select({ nome: negocios.nome }).from(negocios).where(eq(negocios.id, negocioId)),
  ]);

  return {
    insumos: linhas.map((i) => ({
      insumoId: i.id,
      nome: i.nome,
      categoria: i.categoria,
      unidade: i.unidade,
      volume: i.volume,
      preco: i.custo,
      cadastro: cadastros.get(i.id) ?? null,
    })),
    escolhas,
    produzir: paraProduzir(
      listaFichas.map((f) => ({
        fichaId: f.id,
        nome: f.nome,
        categoria: f.categoria ?? "Sem categoria",
        tipo: f.tipo === "produto" ? "produto" : "preparacao",
        cadastro: deFichas.get(f.id) ?? null,
      })),
    ),
    ...apoio,
    negocio: negocio?.nome ?? "",
  };
}
