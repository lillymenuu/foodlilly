import { nomeUnidade } from "../_comum/tipos";
import type { Posicao } from "../_comum/tipos";

import { ORIGENS, saldoNa, valorNa, type ItemPosicionado } from "./tipos";

const MOEDA = '"R$" #,##0.00';

/** Planilha com o que há em cada posição (e sem posição). Carrega o exceljs só ao clicar. */
export async function baixarRelatorioPosicoes(posicoes: Posicao[], itens: ItemPosicionado[]) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Posições");
  ws.columns = [
    { header: "Posição", key: "posicao", width: 24 },
    { header: "Item", key: "item", width: 36 },
    { header: "Estoque", key: "origem", width: 14 },
    { header: "Categoria", key: "categoria", width: 22 },
    { header: "Quantidade", key: "qtd", width: 14 },
    { header: "Unidade", key: "unidade", width: 12 },
    { header: "Valor", key: "valor", width: 14 },
  ];
  ws.getRow(1).font = { bold: true };
  const rotulo = Object.fromEntries(ORIGENS.map((o) => [o.valor, o.rotulo]));
  const lugares: { id: string | null; nome: string }[] = [...posicoes, { id: null, nome: "Sem posição" }];
  for (const lugar of lugares)
    for (const i of itens) {
      const qtd = saldoNa(i, lugar.id);
      if (qtd <= 0) continue;
      const linha = ws.addRow({
        posicao: lugar.nome,
        item: i.nome,
        origem: rotulo[i.origem],
        categoria: i.categoria,
        qtd,
        unidade: nomeUnidade(i.unidade, qtd),
        valor: valorNa(i, lugar.id),
      });
      linha.getCell("valor").numFmt = MOEDA;
      linha.getCell("qtd").numFmt = "#,##0.###";
    }
  ws.views = [{ state: "frozen", ySplit: 1 }];

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `posicoes-estoque-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
