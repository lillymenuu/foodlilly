import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categoriasFicha, negocios } from "@/db/schema";
import { r2Configurado } from "@/lib/r2";

import { fracaoDaRef } from "@/app/(app)/modulo-precificacao/receitas/calculo";
import {
  carregarContexto,
  listarFichas,
} from "@/app/(app)/modulo-precificacao/receitas/dados";

import type { FichaProducao, LinhaFicha, Pendencia } from "./tipos";

/** Fichas técnicas (produtos, massas e recheios) prontas para a ficha de produção. */
export async function carregarFichasProducao(negocioId: string) {
  const [contexto, lista, categorias, [negocio]] = await Promise.all([
    carregarContexto(negocioId),
    listarFichas(negocioId),
    db
      .select({ id: categoriasFicha.id, nome: categoriasFicha.nome })
      .from(categoriasFicha)
      .where(eq(categoriasFicha.negocioId, negocioId)),
    db
      .select({ nome: negocios.nome })
      .from(negocios)
      .where(eq(negocios.id, negocioId))
      .limit(1),
  ]);
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]));
  const porId = new Map(lista.map((f) => [f.id, f]));

  const fichas: FichaProducao[] = lista.map((f) => {
    const itens: LinhaFicha[] = [];
    const equipamentos: FichaProducao["equipamentos"] = [];
    let minutos = 0;

    for (const item of f.itens) {
      if (item.tipo === "ingrediente" || item.tipo === "embalagem") {
        const insumo = contexto.insumos.get(item.refId);
        if (!insumo) continue;
        itens.push({
          // A categoria de sistema (embalagens) decide, como no cálculo do CMV.
          grupo: insumo.embalagem ? "embalagem" : "ingrediente",
          nome: insumo.nome,
          quantidade: item.quantidade,
          unidade: insumo.unidade,
        });
      } else if (item.tipo === "receita" || item.tipo === "produto") {
        const ref = porId.get(item.refId);
        if (!ref) continue;
        itens.push({
          grupo: "receita",
          nome: ref.nome,
          quantidade: item.quantidade,
          unidade: item.emUnidades ? "unidade" : "g",
          fichaId: ref.id,
          fracao: fracaoDaRef(item, ref),
        });
      } else if (item.tipo === "equipamento") {
        minutos += item.quantidade;
        const e = contexto.equipamentos.get(item.refId);
        if (e) equipamentos.push({ nome: e.nome, minutos: item.quantidade });
      } else {
        minutos += item.quantidade;
      }
    }

    const pendencias: Pendencia[] = [];
    if (!itens.some((i) => i.grupo !== "embalagem")) pendencias.push("itens");
    if (!f.modoPreparo.length) pendencias.push("preparo");
    if (!f.foto) pendencias.push("foto");
    if (!f.pesoTotalG) pendencias.push("peso");

    return {
      id: f.id,
      tipo: f.tipo,
      nome: f.nome,
      categoria: f.categoriaId ? (nomeCategoria.get(f.categoriaId) ?? null) : null,
      foto: f.foto ?? null,
      rendimento: f.rendimento,
      pesoTotalG: f.pesoTotalG,
      tempoMin: f.tempoPreparoMin || minutos || null,
      passos: f.modoPreparo,
      itens,
      equipamentos,
      atualizadoEm: f.atualizadoEm,
      pendencias,
    };
  });

  return {
    fichas,
    negocio: negocio?.nome ?? "",
    fotosAtivas: r2Configurado(),
  };
}
