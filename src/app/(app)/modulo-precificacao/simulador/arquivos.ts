/**
 * Arquivos da simulação (PDF e Excel), gerados no navegador.
 * As bibliotecas só carregam ao clicar.
 */
import { formatarMoeda, formatarPercentual } from "@/lib/numero-br";

import type { CellHookData } from "jspdf-autotable";

import type { ResultadoSimulacao, Taxas } from "./calculo";

export type DadosArquivo = {
  nome: string;
  negocio: string;
  itens: { nome: string; tipo: string; quantidade: number; custo: number }[];
  r: ResultadoSimulacao;
  taxas: Taxas;
  margemMeta: number;
};

type RGB = [number, number, number];
/** Cores do tema (espelham globals.css). */
const COR = {
  primaria: [54, 65, 245],
  primariaSuave: [236, 243, 255],
  texto: [29, 41, 57],
  textoSuave: [102, 112, 133],
  verde: [2, 122, 72],
  vermelho: [180, 35, 24],
  borda: [228, 231, 236],
  zebra: [249, 250, 251],
} satisfies Record<string, RGB>;

/** Nome de arquivo sem caracteres problemáticos. */
const nomeArquivo = (nome: string, ext: string) =>
  `${
    nome
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\w-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "simulacao"
  }.${ext}`;

const dataGeracao = () =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  })
    .format(new Date())
    .replace(",", " às");

/** Linhas do resumo, iguais no PDF e no Excel. */
function linhasResumo(d: DadosArquivo): [string, number, "moeda" | "pct"][] {
  const { r, taxas } = d;
  return [
    ["Preço do combo", r.preco, "moeda"],
    ["Produção dos produtos", r.custoProdutos, "moeda"],
    ["Embalagens", r.embalagens, "moeda"],
    ["Itens industrializados", r.industrializados, "moeda"],
    ["Custo total", r.custoTotal, "moeda"],
    [`Imposto (${formatarPercentual(taxas.imposto)})`, r.imposto, "moeda"],
    [
      `Maquineta (${formatarPercentual(taxas.taxaCredito)})`,
      r.taxaCredito,
      "moeda",
    ],
    [r.sobra < 0 ? "Prejuízo por combo" : "Sobra por combo", r.sobra, "moeda"],
    ["Margem", r.margem, "pct"],
  ];
}

const formatar = (v: number, f: "moeda" | "pct") =>
  f === "moeda" ? formatarMoeda(v) : formatarPercentual(v);

export async function baixarPdfSimulacao(d: DadosArquivo) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const L = doc.internal.pageSize.getWidth();
  const A = doc.internal.pageSize.getHeight();
  const M = 16;

  // Cabeçalho: marca + título
  doc.setFillColor(...COR.primaria);
  doc.roundedRect(M, M, 9, 9, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("f", M + 4.5, M + 6.4, { align: "center" });
  doc.setTextColor(...COR.texto);
  doc.setFontSize(16);
  doc.text("Simulação de promoção", M + 13, M + 4.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COR.textoSuave);
  doc.text(
    [d.negocio, `Gerado em ${dataGeracao()}`].filter(Boolean).join(" · "),
    M + 13,
    M + 9,
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...COR.texto);
  doc.text(d.nome, M, M + 22);

  const estilo = {
    theme: "plain" as const,
    margin: { left: M, right: M },
    styles: {
      font: "helvetica",
      fontSize: 9.5,
      textColor: COR.texto,
      cellPadding: { top: 2.4, bottom: 2.4, left: 3, right: 3 },
      lineColor: COR.borda,
    },
    headStyles: {
      fillColor: COR.primariaSuave,
      textColor: COR.primaria,
      fontStyle: "bold" as const,
    },
    alternateRowStyles: { fillColor: COR.zebra },
    // Título da coluna com o mesmo alinhamento dos valores.
    didParseCell: (c: CellHookData) => {
      if (c.section === "head" && c.column.index > 0)
        c.cell.styles.halign =
          c.table.columns.length === 4 && c.column.index === 1 ? "center" : "right";
    },
  };

  // Itens do combo
  autoTable(doc, {
    ...estilo,
    startY: M + 27,
    head: [["Item", "Qtd.", "Custo un.", "Custo"]],
    body: d.itens.map((i) => [
      `${i.nome}${i.tipo === "industrializado" ? " (industrializado)" : ""}`,
      String(i.quantidade),
      formatarMoeda(i.custo),
      formatarMoeda(i.custo * i.quantidade),
    ]),
    columnStyles: {
      1: { halign: "center", cellWidth: 18 },
      2: { halign: "right", cellWidth: 30 },
      3: { halign: "right", cellWidth: 30 },
    },
  });

  // Resumo
  const resumo = linhasResumo(d);
  const yResumo =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 8;
  autoTable(doc, {
    ...estilo,
    startY: yResumo,
    head: [["Resumo", ""]],
    body: resumo.map(([rotulo, v, f]) => [rotulo, formatar(v, f)]),
    columnStyles: { 1: { halign: "right", cellWidth: 40 } },
    didParseCell: (c) => {
      if (c.section !== "body") return;
      const rotulo = resumo[c.row.index][0];
      if (rotulo === "Custo total" || rotulo.startsWith("Preço"))
        c.cell.styles.fontStyle = "bold";
      if (c.row.index === resumo.length - 2) {
        c.cell.styles.fontStyle = "bold";
        c.cell.styles.textColor = d.r.sobra < 0 ? COR.vermelho : COR.verde;
      }
    },
  });

  // Margem meta e apps
  const extras: string[][] = [];
  if (d.r.precoMeta !== null)
    extras.push([
      `Preço para ${formatarPercentual(d.margemMeta, 0)} de margem (meta)`,
      formatarMoeda(d.r.precoMeta),
    ]);
  for (const a of d.r.apps)
    extras.push([
      `${a.nome} (taxa ${formatarPercentual(a.taxa)})`,
      formatarMoeda(a.preco),
    ]);
  if (extras.length) {
    autoTable(doc, {
      ...estilo,
      startY:
        (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
          .finalY + 8,
      head: [["Preços sugeridos", ""]],
      body: extras,
      columnStyles: { 1: { halign: "right", cellWidth: 40 } },
    });
  }

  doc.setFontSize(8);
  doc.setTextColor(...COR.textoSuave);
  doc.text("Simulado no foodlilly", M, A - 10);
  doc.text(d.negocio, L - M, A - 10, { align: "right" });

  doc.save(nomeArquivo(d.nome, "pdf"));
}

export async function baixarExcelSimulacao(d: DadosArquivo) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "foodlilly";
  const ws = wb.addWorksheet("Simulação");
  ws.columns = [
    { width: 44 },
    { width: 10 },
    { width: 16 },
    { width: 16 },
  ];
  const MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
  const azul = { argb: "FF3641F5" };
  const cabecalho = (linha: import("exceljs").Row) => {
    linha.font = { bold: true, color: azul };
    linha.eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFECF3FF" },
      };
    });
  };

  ws.addRow([d.nome]).font = { bold: true, size: 14 };
  ws.addRow([
    [d.negocio, `Gerado em ${dataGeracao()}`].filter(Boolean).join(" · "),
  ]).font = { color: { argb: "FF667085" } };
  ws.addRow([]);

  cabecalho(ws.addRow(["Item", "Qtd.", "Custo un.", "Custo"]));
  for (const i of d.itens) {
    const n = ws.rowCount + 1;
    const linha = ws.addRow([
      `${i.nome}${i.tipo === "industrializado" ? " (industrializado)" : ""}`,
      i.quantidade,
      i.custo,
      { formula: `B${n}*C${n}`, result: i.custo * i.quantidade },
    ]);
    linha.getCell(3).numFmt = MOEDA;
    linha.getCell(4).numFmt = MOEDA;
  }
  ws.addRow([]);

  cabecalho(ws.addRow(["Resumo", "", "", "Valor"]));
  for (const [rotulo, v, f] of linhasResumo(d)) {
    const linha = ws.addRow([rotulo, "", "", v]);
    linha.getCell(4).numFmt = f === "moeda" ? MOEDA : "0.0%";
    if (rotulo === "Custo total" || rotulo.startsWith("Preço"))
      linha.font = { bold: true };
  }

  const extras: [string, number][] = [];
  if (d.r.precoMeta !== null)
    extras.push([
      `Preço para ${formatarPercentual(d.margemMeta, 0)} de margem (meta)`,
      d.r.precoMeta,
    ]);
  for (const a of d.r.apps)
    extras.push([`${a.nome} (taxa ${formatarPercentual(a.taxa)})`, a.preco]);
  if (extras.length) {
    ws.addRow([]);
    cabecalho(ws.addRow(["Preços sugeridos", "", "", "Valor"]));
    for (const [rotulo, v] of extras)
      ws.addRow([rotulo, "", "", v]).getCell(4).numFmt = MOEDA;
  }

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo(d.nome, "xlsx");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
