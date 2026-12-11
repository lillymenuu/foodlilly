/** Excel de um relatório do estoque: aba Resumo + uma aba por seção. exceljs só carrega ao clicar. */
import type { Relatorio, TipoColuna } from "./relatorios";

const FORMATO: Partial<Record<TipoColuna, string>> = {
  qtd: "#,##0.###",
  moeda: '"R$" #,##0.00',
  custo: '"R$" #,##0.00####',
  pct: "0.0%",
};
const AZUL = "FF3641F5";
const AZUL_SUAVE = "FFECF3FF";

/** Nome de aba válido no Excel (até 31 caracteres, sem : \ / ? * [ ]) e único. */
function nomeAba(nome: string, usados: Set<string>) {
  let base = nome.replace(/[:\\/?*[\]]/g, " ").slice(0, 31);
  let n = 2;
  while (usados.has(base)) base = `${nome.slice(0, 28)} ${n++}`;
  usados.add(base);
  return base;
}

export async function gerarExcel(r: Relatorio, negocio: string) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "foodlilly";
  const usados = new Set<string>();

  const resumo = wb.addWorksheet(nomeAba("Resumo", usados));
  resumo.columns = [{ width: 34 }, { width: 44 }];
  resumo.addRow([r.titulo]).font = { bold: true, size: 14 };
  resumo.addRow([r.subtitulo]).font = { color: { argb: "FF667085" } };
  if (negocio) resumo.addRow(["Negócio", negocio]);
  resumo.addRow([
    "Gerado em",
    new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date()),
  ]);
  resumo.addRow([]);
  for (const c of r.resumo) {
    const linha = resumo.addRow([c.rotulo, c.valor ?? "–"]);
    linha.getCell(1).font = { bold: true };
    const f = FORMATO[c.tipo];
    if (f && typeof c.valor === "number") linha.getCell(2).numFmt = f;
    linha.getCell(2).alignment = { horizontal: "left" };
  }
  if (r.notas.length) {
    resumo.addRow([]);
    resumo.addRow(["Observações"]).font = { bold: true };
    for (const nota of r.notas) {
      const linha = resumo.addRow([nota]);
      resumo.mergeCells(linha.number, 1, linha.number, 2);
      linha.getCell(1).alignment = { wrapText: true, vertical: "top" };
      linha.height = 30;
    }
  }

  for (const s of r.secoes) {
    const ws = wb.addWorksheet(nomeAba(s.titulo, usados));
    ws.columns = s.colunas.map((c) => ({
      header: c.titulo,
      width: c.largura ? Math.round(c.largura / 1.6) : c.tipo === "texto" ? 14 : 15,
    }));
    const cab = ws.getRow(1);
    cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    if (!s.linhas.length && s.vazio) ws.addRow([s.vazio]).font = { italic: true, color: { argb: "FF667085" } };
    for (const l of s.linhas) {
      const linha = ws.addRow(l.celulas.map((v) => v ?? ""));
      s.colunas.forEach((c, i) => {
        const f = FORMATO[c.tipo];
        if (f && typeof l.celulas[i] === "number") linha.getCell(i + 1).numFmt = f;
      });
    }
    if (s.total && s.linhas.length) {
      const linha = ws.addRow(s.total.map((v) => v ?? ""));
      linha.font = { bold: true };
      linha.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL_SUAVE } };
      s.colunas.forEach((c, i) => {
        const f = FORMATO[c.tipo];
        if (f && typeof s.total![i] === "number") linha.getCell(i + 1).numFmt = f;
      });
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `${r.arquivo}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
