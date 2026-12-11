/**
 * PDF das etiquetas para a impressora térmica (jsPDF, carregado só ao imprimir).
 * Cada página é uma linha da bobina: as colunas lado a lado, no tamanho exato do papel.
 */
import type { ConfigEtiquetas } from "@/lib/etiquetas";

import type { Desenho } from "./desenho";
import { emLinhas, larguraBobina, modulosQr } from "./fila";

export async function montarPdfEtiquetas(etiquetas: Desenho[], config: ConfigEtiquetas) {
  const { jsPDF } = await import("jspdf");
  const w = larguraBobina(config);
  const h = config.altura;
  const orientacao = w > h ? "landscape" : "portrait";
  const doc = new jsPDF({ unit: "mm", format: [w, h], orientation: orientacao, compress: true });
  doc.setProperties({ title: "Etiquetas" });
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setFillColor(0, 0, 0);
  doc.setLineWidth(0.25);

  emLinhas(etiquetas, config.colunas).forEach((linha, n) => {
    if (n > 0) doc.addPage([w, h], orientacao);
    linha.forEach((desenho, coluna) => {
      const dx = coluna * (config.largura + config.vaoColunas);
      for (const op of desenho.ops) {
        if (op.t === "texto") {
          doc.setFont("helvetica", op.negrito ? "bold" : "normal");
          doc.setFontSize(op.tam);
          doc.text(op.texto, dx + op.x, op.y, { align: op.alinhar ?? "left", baseline: "alphabetic" });
        } else if (op.t === "linha") {
          doc.line(dx + op.x1, op.y1, dx + op.x2, op.y2);
        } else {
          const { lado, escuros } = modulosQr(op.conteudo);
          const m = op.lado / lado;
          for (const [l, c] of escuros) doc.rect(dx + op.x + c * m, op.y + l * m, m + 0.01, m + 0.01, "F");
        }
      }
    });
  });
  return doc;
}

/**
 * Abre o PDF numa aba já aberta (pedindo a impressão) ou, sem a aba (bloqueador de janelas), baixa o arquivo.
 * A aba é aberta por quem chama, no clique, antes de qualquer espera.
 */
export async function imprimirEtiquetas(etiquetas: Desenho[], config: ConfigEtiquetas, aba: Window | null) {
  const doc = await montarPdfEtiquetas(etiquetas, config);
  if (aba && !aba.closed) {
    doc.autoPrint();
    aba.location.href = String(doc.output("bloburl"));
  } else {
    doc.save("etiquetas.pdf");
  }
}

/** Aba em branco com um aviso, aberta no clique (antes da espera, para não ser bloqueada). */
export function abrirAbaImpressao() {
  const aba = window.open("", "_blank");
  if (aba) {
    aba.document.title = "Etiquetas";
    aba.document.body.style.fontFamily = "sans-serif";
    aba.document.body.textContent = "Preparando as etiquetas...";
  }
  return aba;
}
