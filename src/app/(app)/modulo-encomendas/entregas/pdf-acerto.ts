/**
 * PDF do acerto de um entregador (A4 retrato), gerado no navegador.
 * jspdf e jspdf-autotable só carregam ao clicar.
 */
import { formatarMoeda } from "@/lib/numero-br";

import { textoPagamento, type Entregador, type EntregaAcerto } from "../_comum/entregas";
import { dataBr } from "../_comum/tipos";

type RGB = [number, number, number];
/** Cores do tema (espelham globals.css). */
const COR = {
  primaria: [54, 65, 245],
  primariaSuave: [236, 243, 255],
  texto: [29, 41, 57],
  textoSuave: [102, 112, 133],
  verde: [2, 122, 72],
  borda: [228, 231, 236],
  branco: [255, 255, 255],
  zebra: [249, 250, 251],
} satisfies Record<string, RGB>;

export type DadosPdfAcerto = {
  negocio: string;
  entregador: Entregador;
  inicio: string;
  fim: string;
  entregas: EntregaAcerto[];
  diasPendentes: string[];
  total: number;
  pago: number;
  saldo: number;
};

export async function pdfAcerto(d: DadosPdfAcerto) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const L = doc.internal.pageSize.getWidth();
  const A = doc.internal.pageSize.getHeight();
  const M = 14;
  const geradoEm = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })
    .format(new Date())
    .replace(",", " às");

  const texto = (t: string, x: number, y: number, o: { tam?: number; negrito?: boolean; c?: RGB; alinhar?: "left" | "right" | "center" } = {}) => {
    doc.setFont("helvetica", o.negrito ? "bold" : "normal");
    doc.setFontSize(o.tam ?? 10);
    doc.setTextColor(...(o.c ?? COR.texto));
    doc.text(t, x, y, { align: o.alinhar ?? "left" });
  };

  // Cabeçalho
  doc.setFillColor(...COR.primaria);
  doc.rect(0, 0, L, 34, "F");
  texto("Acerto de entregas", M, 15, { tam: 18, negrito: true, c: COR.branco });
  texto(`${d.entregador.nome} · ${dataBr(d.inicio)} a ${dataBr(d.fim)}`, M, 23, { tam: 11, c: COR.branco });
  texto(textoPagamento(d.entregador, formatarMoeda), M, 29, { tam: 9, c: COR.branco });
  if (d.negocio) texto(d.negocio, L - M, 15, { tam: 10, negrito: true, c: COR.branco, alinhar: "right" });

  // Resumo
  const qtd = d.entregas.reduce((s, x) => s + x.quantidade, 0);
  const cartoes: [string, string][] = [
    ["Entregas", String(qtd)],
    ["Total devido", formatarMoeda(d.total)],
    ["Já pago", formatarMoeda(d.pago)],
    ["Saldo", formatarMoeda(d.saldo)],
  ];
  const w = (L - 2 * M - 3 * 4) / 4;
  cartoes.forEach(([r, v], i) => {
    const x = M + i * (w + 4);
    doc.setFillColor(...COR.primariaSuave);
    doc.roundedRect(x, 42, w, 20, 2, 2, "F");
    texto(r, x + 4, 49, { tam: 8, c: COR.textoSuave });
    texto(v, x + 4, 57, { tam: 13, negrito: true });
  });

  // Entregas
  const linhas = d.entregas.map((x) => [dataBr(x.data), x.descricao, String(x.quantidade), formatarMoeda(x.valor), x.acertoId ? "Pago" : "Pendente"]);
  for (const dia of d.diasPendentes) linhas.push([dataBr(dia), "Diária", "", formatarMoeda(d.entregador.diaria), "Pendente"]);
  linhas.sort((a, b) => a[0].split("/").reverse().join("").localeCompare(b[0].split("/").reverse().join("")));

  autoTable(doc, {
    startY: 70,
    margin: { left: M, right: M, bottom: 18 },
    head: [["Data", "Descrição", "Qtd", "Valor", "Situação"]],
    body: linhas.length ? linhas : [["", "Nenhuma entrega no período", "", "", ""]],
    foot: [["", "Saldo a pagar", "", formatarMoeda(d.saldo), ""]],
    styles: { font: "helvetica", fontSize: 9, textColor: COR.texto, lineColor: COR.borda, lineWidth: 0.1, cellPadding: 2.2 },
    headStyles: { fillColor: COR.primaria, textColor: COR.branco, fontStyle: "bold" },
    footStyles: { fillColor: COR.primariaSuave, textColor: COR.texto, fontStyle: "bold" },
    alternateRowStyles: { fillColor: COR.zebra },
    columnStyles: { 0: { cellWidth: 24 }, 2: { cellWidth: 14, halign: "right" }, 3: { cellWidth: 28, halign: "right" }, 4: { cellWidth: 24 } },
    didParseCell: (c) => {
      if (c.section === "body" && c.column.index === 4 && c.cell.raw === "Pago") c.cell.styles.textColor = COR.verde;
    },
  });

  // Assinatura
  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  if (y > A - 30) {
    doc.addPage();
    y = 40;
  }
  doc.setDrawColor(...COR.textoSuave);
  doc.line(M, y, M + 80, y);
  texto(`${d.entregador.nome}`, M, y + 5, { tam: 9, c: COR.textoSuave });
  doc.line(L - M - 60, y, L - M, y);
  texto("Data", L - M - 60, y + 5, { tam: 9, c: COR.textoSuave });

  // Rodapé
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    texto(`${d.negocio ? `${d.negocio} · ` : ""}Gerado em ${geradoEm}`, M, A - 8, { tam: 8, c: COR.textoSuave });
    texto(`${p} / ${paginas}`, L - M, A - 8, { tam: 8, c: COR.textoSuave, alinhar: "right" });
  }

  const arquivo = `acerto-${d.entregador.nome.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}-${d.inicio}-a-${d.fim}.pdf`;
  doc.save(arquivo);
}
