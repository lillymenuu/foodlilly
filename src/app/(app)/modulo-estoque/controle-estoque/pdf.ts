/**
 * PDF de um relatório do estoque (A4 paisagem), gerado no navegador.
 * jspdf e jspdf-autotable só carregam ao clicar.
 */
import { formatarCelula, type Relatorio, type Tom } from "./relatorios";

type RGB = [number, number, number];
/** Cores do tema (espelham globals.css; o PDF precisa delas em RGB). */
const COR = {
  primaria: [54, 65, 245],
  primariaSuave: [236, 243, 255],
  laranjaSuave: [253, 236, 205],
  laranjaTexto: [147, 85, 10],
  texto: [29, 41, 57],
  textoSuave: [102, 112, 133],
  verde: [2, 122, 72],
  verdeSuave: [223, 239, 230],
  vermelho: [180, 35, 24],
  vermelhoSuave: [252, 228, 226],
  borda: [228, 231, 236],
  branco: [255, 255, 255],
  zebra: [249, 250, 251],
  cinzaSuave: [242, 244, 247],
} satisfies Record<string, RGB>;

const TOM: Record<Tom, { fundo: RGB; texto: RGB }> = {
  perigo: { fundo: COR.vermelhoSuave, texto: COR.vermelho },
  atencao: { fundo: COR.laranjaSuave, texto: COR.laranjaTexto },
  sucesso: { fundo: COR.verdeSuave, texto: COR.verde },
  primario: { fundo: COR.primariaSuave, texto: COR.primaria },
};

export async function gerarPdf(r: Relatorio, negocio: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const L = doc.internal.pageSize.getWidth();
  const A = doc.internal.pageSize.getHeight();
  const M = 12;
  const util = L - 2 * M;
  const geradoEm = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  })
    .format(new Date())
    .replace(",", " às");

  const texto = (
    t: string,
    x: number,
    y: number,
    o: { tam?: number; negrito?: boolean; c?: RGB; alinhar?: "left" | "right" | "center"; maxW?: number } = {},
  ) => {
    doc.setFont("helvetica", o.negrito ? "bold" : "normal");
    doc.setFontSize(o.tam ?? 10);
    doc.setTextColor(...(o.c ?? COR.texto));
    let s = t;
    if (o.maxW && doc.getTextWidth(s) > o.maxW) {
      while (s.length > 1 && doc.getTextWidth(`${s}...`) > o.maxW) s = s.slice(0, -1);
      s = `${s.trimEnd()}...`;
    }
    doc.text(s, x, y, { align: o.alinhar ?? "left" });
  };

  /** Marca do foodlilly: quadrado azul com "f" branco + nome. */
  const marca = (x: number, y: number, tam: number) => {
    doc.setFillColor(...COR.primaria);
    doc.roundedRect(x, y, tam, tam, tam * 0.25, tam * 0.25, "F");
    texto("f", x + tam / 2, y + tam * 0.74, { tam: tam * 2.3, negrito: true, c: COR.branco, alinhar: "center" });
    texto("foodlilly", x + tam + 2, y + tam * 0.72, { tam: tam * 1.55, negrito: true });
  };

  // Cabeçalho
  marca(M, M, 9);
  texto(r.titulo.toUpperCase(), M + 44, M + 4.5, { tam: 13, negrito: true });
  texto(r.subtitulo, M + 44, M + 9.5, { tam: 9, c: COR.textoSuave });
  if (negocio) texto(negocio, L - M, M + 4.5, { tam: 11, negrito: true, alinhar: "right", maxW: 90 });
  texto(`Gerado em ${geradoEm}`, L - M, M + 9.5, { tam: 9, c: COR.textoSuave, alinhar: "right" });

  // Resumo em cartões
  let y = M + 17;
  const n = r.resumo.length;
  const gap = 4;
  const w = (util - gap * (n - 1)) / n;
  r.resumo.forEach((c, i) => {
    const x = M + i * (w + gap);
    const tom = c.tom ? TOM[c.tom] : { fundo: COR.cinzaSuave, texto: COR.texto };
    doc.setFillColor(...tom.fundo);
    doc.roundedRect(x, y, w, 17, 2.5, 2.5, "F");
    texto(c.rotulo, x + 4, y + 6, { tam: 8, c: COR.textoSuave, maxW: w - 8 });
    texto(formatarCelula(c.valor, c.tipo), x + 4, y + 13, { tam: 13, negrito: true, c: tom.texto, maxW: w - 8 });
  });
  y += 17 + 9;

  // Seções
  for (const s of r.secoes) {
    if (y > A - 45) {
      doc.addPage();
      y = M + 4;
    }
    texto(s.titulo, M, y, { tam: 11, negrito: true });
    const alinhar = s.colunas.map((c) => (c.tipo === "texto" ? "left" : "right") as "left" | "right");
    const vazio = !s.linhas.length;
    autoTable(doc, {
      startY: y + 3,
      margin: { left: M, right: M, top: M, bottom: 22 },
      head: [s.colunas.map((c) => c.titulo)],
      body: vazio
        ? [[{ content: s.vazio, colSpan: s.colunas.length, styles: { halign: "center", textColor: COR.textoSuave } }]]
        : s.linhas.map((l) => l.celulas.map((v, i) => formatarCelula(v, s.colunas[i].tipo))),
      foot: s.total && !vazio
        ? [s.total.map((v, i) => (v == null ? "" : formatarCelula(v, s.colunas[i].tipo)))]
        : undefined,
      showFoot: "lastPage",
      styles: {
        font: "helvetica",
        fontSize: 7.5,
        cellPadding: { top: 2.2, bottom: 2.2, left: 1.8, right: 1.8 },
        textColor: COR.texto,
        lineColor: COR.borda,
        lineWidth: { bottom: 0.2 },
        overflow: "linebreak",
      },
      headStyles: { fillColor: COR.primaria, textColor: COR.branco, fontStyle: "bold", fontSize: 7.5 },
      footStyles: { fillColor: COR.primariaSuave, textColor: COR.texto, fontStyle: "bold" },
      alternateRowStyles: { fillColor: COR.zebra },
      columnStyles: Object.fromEntries(
        s.colunas.map((c, i) => [i, { halign: alinhar[i], ...(c.largura ? { cellWidth: c.largura } : {}) }]),
      ),
      didParseCell: (c) => {
        if (c.section === "head" || c.section === "foot") {
          c.cell.styles.halign = alinhar[c.column.index];
          return;
        }
        if (vazio) return;
        const linha = s.linhas[c.row.index];
        if (!linha?.tom || !linha.destaque?.includes(c.column.index)) return;
        c.cell.styles.textColor = TOM[linha.tom].texto;
        c.cell.styles.fontStyle = "bold";
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Notas
  if (r.notas.length) {
    doc.setFontSize(8);
    const linhas = r.notas.flatMap((t) => doc.splitTextToSize(`• ${t}`, util) as string[]);
    if (y + linhas.length * 4 > A - 24) {
      doc.addPage();
      y = M + 4;
    }
    texto("Observações", M, y, { tam: 9, negrito: true });
    linhas.forEach((l, i) => texto(l, M, y + 5 + i * 4, { tam: 8, c: COR.textoSuave }));
  }

  // Rodapé em todas as páginas
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    const yr = A - 14;
    doc.setDrawColor(...COR.borda);
    doc.setLineWidth(0.3);
    doc.line(M, yr, L - M, yr);
    marca(M, yr + 3, 5);
    texto(negocio ? `${r.titulo} · ${negocio}` : r.titulo, M + 28, yr + 5.5, { tam: 8, negrito: true, maxW: util - 60 });
    texto(`Gerado pelo foodlilly em ${geradoEm}.`, M + 28, yr + 9.5, { tam: 7.5, c: COR.textoSuave });
    texto(`${i} / ${total}`, L - M, yr + 7.5, { tam: 9, c: COR.textoSuave, alinhar: "right" });
  }

  doc.save(`${r.arquivo}.pdf`);
}
