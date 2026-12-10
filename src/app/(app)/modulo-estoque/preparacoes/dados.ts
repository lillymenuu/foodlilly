import "server-only";

import {
  carregarTudo,
  listarCategoriasFicha,
} from "../../modulo-precificacao/receitas/dados";
import { gramasPorUnidadeFicha } from "../../modulo-precificacao/receitas/calculo";
import { carregarCadastros, listarApoio } from "../_comum/dados";
import type { Posicao, PreparacaoEstoque, Responsavel } from "../_comum/tipos";

/** Massas e recheios do Precificar, cada um com o estoque (ou null, nunca produzido). */
export async function carregarEstoquePreparacoes(negocioId: string): Promise<{
  preparacoes: PreparacaoEstoque[];
  categorias: string[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
}> {
  const [{ fichas, resultados }, catMassa, catRecheio, cadastros, apoio] = await Promise.all([
    carregarTudo(negocioId),
    listarCategoriasFicha(negocioId, "massa"),
    listarCategoriasFicha(negocioId, "recheio"),
    carregarCadastros(negocioId, "ficha"),
    listarApoio(negocioId),
  ]);
  const nomeCategoria = new Map([...catMassa, ...catRecheio].map((c) => [c.id, c.nome]));

  const preparacoes: PreparacaoEstoque[] = fichas.flatMap((f) =>
    f.tipo === "produto"
      ? []
      : [
          {
            fichaId: f.id,
            nome: f.nome,
            categoria: (f.categoriaId && nomeCategoria.get(f.categoriaId)) || "Sem categoria",
            tipo: f.tipo,
            unidade: "unidade" as const,
            gramasPorUnidade: gramasPorUnidadeFicha(f),
            custoUnitario: resultados.get(f.id)?.custoPorcao ?? 0,
            insumosNaFicha: f.itens.filter(
              (i) => i.tipo === "ingrediente" || i.tipo === "embalagem" || i.tipo === "receita",
            ).length,
            cadastro: cadastros.get(f.id) ?? null,
          },
        ],
  );
  const categorias = [...new Set(preparacoes.map((p) => p.categoria))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  return { preparacoes, categorias, ...apoio };
}
