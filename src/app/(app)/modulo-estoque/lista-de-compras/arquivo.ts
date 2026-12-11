/** Lista de compras em PDF ou Excel (mesmos desenhos dos relatórios do Controle de estoque). */
import { hojeBr, dataBr } from "../_comum/tipos";
import type { Relatorio } from "../controle-estoque/relatorios";

import { porCategoria, textoCompra, textoQuantidade, type Lista } from "./tipos";

const MOTIVO = { critico: "Crítico", atencao: "Atenção", incluido: "Adicionado", avulso: "Avulso" } as const;

export function relatorioDaLista(lista: Lista): Relatorio {
  return {
    tipo: "compras",
    titulo: "Lista de compras",
    subtitulo: `Montada em ${dataBr(hojeBr())} · marque cada item ao colocar no carrinho`,
    resumo: [
      { rotulo: "Itens", valor: lista.itens.length, tipo: "qtd", tom: "primario" },
      { rotulo: "Já comprados", valor: lista.comprados, tipo: "qtd", tom: "sucesso" },
      { rotulo: "Estimado", valor: lista.total, tipo: "moeda", tom: "atencao" },
    ],
    secoes: porCategoria(lista.itens).map(([categoria, itens]) => ({
      titulo: categoria,
      colunas: [
        { titulo: "OK", tipo: "texto", largura: 12 },
        { titulo: "Item", tipo: "texto", largura: 80 },
        { titulo: "Comprar", tipo: "texto", largura: 40 },
        { titulo: "Quantidade", tipo: "texto", largura: 32 },
        { titulo: "Estimado", tipo: "moeda" },
        { titulo: "Motivo", tipo: "texto" },
      ],
      linhas: itens.map((i) => ({
        celulas: [
          i.comprado ? "[x]" : "[  ]",
          i.nome,
          i.insumo ? textoCompra(i.embalagens, i.insumo.volume, i.insumo.unidade) : (i.detalhe ?? ""),
          i.insumo && i.quantidade != null ? textoQuantidade(i.quantidade, i.insumo.unidade) : "",
          i.estimado,
          MOTIVO[i.motivo],
        ],
        tom: i.motivo === "critico" ? "perigo" : i.motivo === "atencao" ? "atencao" : undefined,
        destaque: [5],
      })),
      total: itens.some((i) => i.estimado != null)
        ? ["", "Subtotal", "", "", itens.reduce((s, i) => s + (i.estimado ?? 0), 0), ""]
        : undefined,
      vazio: "",
    })),
    notas: [
      "Comprar = embalagens do cadastro do insumo, o suficiente para voltar ao ponto de pedido.",
      "Estimado pelo preço da embalagem no cadastro do insumo: confira os preços na hora.",
      "Ao voltar, use Concluir compras na tela para registrar tudo no estoque de uma vez.",
    ],
    arquivo: `lista-de-compras-${hojeBr()}`,
  };
}
