import type { Worksheet } from "exceljs";

import { hojeBr, nomeUnidade, SITUACOES } from "../_comum/tipos";
import { ORIGENS, type Origem } from "../posicoes/tipos";

import { situacaoItem, type Controle } from "./tipos";

const MOEDA = '"R$" #,##0.00';
const QTD = "#,##0.###";
const PCT = "0.0%";

function cabecalho(ws: Worksheet) {
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

/**
 * Planilha do controle de estoque de um estoque e período: Resumo, Itens e Curva ABC.
 * Carrega o exceljs só ao clicar.
 */
export async function baixarRelatorioControle(c: Controle, origem: Origem, periodo: string) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const nomeEstoque = ORIGENS.find((o) => o.valor === origem)?.plural ?? "";

  const resumo = wb.addWorksheet("Resumo");
  resumo.columns = [
    { header: "Indicador", key: "nome", width: 34 },
    { header: "Valor", key: "valor", width: 20 },
  ];
  resumo.getRow(1).font = { bold: true };
  const linhas: [string, number | string | null, string?][] = [
    ["Estoque", nomeEstoque],
    ["Período", periodo],
    ["Gerado em", hojeBr().split("-").reverse().join("/")],
    ["Itens cadastrados", c.itens.length],
    ["Itens com saldo", c.comSaldo],
    ["Categorias", c.categorias],
    ["Valor em estoque", c.valor, MOEDA],
    [origem === "insumo" ? "Consumo no período" : "Custo das saídas no período", c.consumo, MOEDA],
    ...(origem === "insumo"
      ? ([
          ["CMV (ingredientes)", c.cmv, MOEDA],
          ["Não-CMV (embalagens)", c.naoCmv, MOEDA],
        ] as [string, number, string][])
      : []),
    ["Perdas e vencimentos no período", c.perdas, MOEDA],
    ["Giro anual (vezes)", c.giro, "0.0"],
    ["Cobertura (dias)", c.coberturaDias, "0"],
    ["Saúde (acima do ponto de pedido)", c.saude.fracao, PCT],
    ["Itens para repor", c.paraRepor.length],
    ["Lotes vencidos", c.vencidos.length],
    ["Lotes vencendo em 7 dias", c.vencendo.length],
  ];
  for (const [nome, valor, formato] of linhas) {
    const linha = resumo.addRow({ nome, valor: valor ?? "–" });
    if (formato && typeof valor === "number") linha.getCell("valor").numFmt = formato;
  }

  const classe = new Map(c.abc.map((l) => [l.item.chave, l]));
  const itens = wb.addWorksheet("Itens");
  itens.columns = [
    { header: "Item", key: "item", width: 36 },
    { header: "Categoria", key: "categoria", width: 22 },
    { header: "Saldo", key: "saldo", width: 12 },
    { header: "Unidade", key: "unidade", width: 12 },
    { header: "Valor em estoque", key: "valor", width: 16 },
    { header: "Situação", key: "situacao", width: 20 },
    { header: "Mínimo", key: "minimo", width: 12 },
    { header: "Ponto de pedido", key: "pedido", width: 16 },
    { header: "Consumo no período", key: "consumoQtd", width: 18 },
    { header: "Consumo (R$)", key: "consumoValor", width: 14 },
    { header: "Classe ABC", key: "classe", width: 11 },
  ];
  cabecalho(itens);
  for (const i of [...c.itens].sort((a, b) => b.cadastro.valor - a.cadastro.valor)) {
    const abc = classe.get(i.chave);
    const linha = itens.addRow({
      item: i.nome,
      categoria: i.categoria,
      saldo: i.cadastro.quantidade,
      unidade: nomeUnidade(i.unidade, i.cadastro.quantidade),
      valor: i.cadastro.valor,
      situacao: SITUACOES[situacaoItem(i)].rotulo,
      minimo: i.cadastro.minimo ?? "",
      pedido: i.cadastro.pontoPedido ?? "",
      consumoQtd: abc?.quantidade ?? 0,
      consumoValor: abc?.valor ?? 0,
      classe: abc?.classe ?? "–",
    });
    for (const k of ["saldo", "minimo", "pedido", "consumoQtd"]) linha.getCell(k).numFmt = QTD;
    for (const k of ["valor", "consumoValor"]) linha.getCell(k).numFmt = MOEDA;
  }

  const curva = wb.addWorksheet("Curva ABC");
  curva.columns = [
    { header: "Posição", key: "pos", width: 9 },
    { header: "Item", key: "item", width: 36 },
    { header: "Consumo", key: "qtd", width: 12 },
    { header: "Unidade", key: "unidade", width: 12 },
    { header: "Valor consumido", key: "valor", width: 16 },
    { header: "% do total", key: "parte", width: 11 },
    { header: "% acumulado", key: "acumulado", width: 13 },
    { header: "Classe", key: "classe", width: 8 },
  ];
  cabecalho(curva);
  c.abc.forEach((l, n) => {
    const linha = curva.addRow({
      pos: n + 1,
      item: l.item.nome,
      qtd: l.quantidade,
      unidade: nomeUnidade(l.item.unidade, l.quantidade),
      valor: l.valor,
      parte: l.parte,
      acumulado: l.acumulado,
      classe: l.classe,
    });
    linha.getCell("qtd").numFmt = QTD;
    linha.getCell("valor").numFmt = MOEDA;
    linha.getCell("parte").numFmt = PCT;
    linha.getCell("acumulado").numFmt = PCT;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `controle-estoque-${origem}-${hojeBr()}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
