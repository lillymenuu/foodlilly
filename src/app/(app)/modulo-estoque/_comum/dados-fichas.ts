import "server-only";

import {
  carregarTudo,
  listarCategoriasFicha,
} from "../../modulo-precificacao/receitas/dados";
import { gramasPorUnidadeFicha } from "../../modulo-precificacao/receitas/calculo";
import { carregarCadastros, listarApoio } from "./dados";
import type { AlvoFicha, FichaEstoque, Posicao, Responsavel } from "./tipos";

/**
 * Fichas do Precificar com o estoque de cada uma (null = nunca produzida):
 * massas e recheios (preparações) ou produtos.
 */
export async function carregarEstoqueFichas(
  negocioId: string,
  alvo: AlvoFicha,
): Promise<{
  fichas: FichaEstoque[];
  categorias: string[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
}> {
  const [{ fichas, resultados }, catMassa, catRecheio, catProduto, cadastros, apoio] = await Promise.all([
    carregarTudo(negocioId),
    listarCategoriasFicha(negocioId, "massa"),
    listarCategoriasFicha(negocioId, "recheio"),
    listarCategoriasFicha(negocioId, "produto"),
    carregarCadastros(negocioId, "ficha"),
    listarApoio(negocioId),
  ]);
  const nomeCategoria = new Map([...catMassa, ...catRecheio, ...catProduto].map((c) => [c.id, c.nome]));

  const lista: FichaEstoque[] = fichas.flatMap((f) =>
    (f.tipo === "produto") !== (alvo === "produto")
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
              (i) => i.tipo !== "mao_obra" && i.tipo !== "equipamento",
            ).length,
            cadastro: cadastros.get(f.id) ?? null,
          },
        ],
  );
  const categorias = [...new Set(lista.map((p) => p.categoria))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  return { fichas: lista, categorias, ...apoio };
}
