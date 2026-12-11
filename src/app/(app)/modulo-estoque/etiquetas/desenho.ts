/**
 * Desenho de uma etiqueta em milímetros (servidor e navegador, sem dependências de tela).
 *
 * Gera uma lista de operações (texto, linha, QR) usada igual pela prévia (SVG) e pelo PDF,
 * então a prévia é o que a impressora recebe. Medidas de texto pela fonte Helvetica
 * (métricas AFM, as mesmas do jsPDF). O que não cabe sai, do menos ao mais importante:
 * instrução, lote/quantidade, conservação, manipulação. Nome, validade e responsável ficam sempre.
 */
import {
  CONSERVACAO,
  dataCurta,
  dataHoraCurta,
  horaCurta,
  type CamposEtiqueta,
  type DadosEtiqueta,
} from "@/lib/etiquetas";

export type Op =
  | { t: "texto"; x: number; y: number; tam: number; negrito: boolean; texto: string; alinhar?: "left" | "center" }
  | { t: "linha"; x1: number; y1: number; x2: number; y2: number }
  | { t: "qr"; x: number; y: number; lado: number; conteudo: string };

// Larguras (em milésimos do tamanho da fonte) dos caracteres 32–126.
const NORMAL = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const NEGRITO = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
const PT_MM = 0.3528;

/** Largura do texto em mm (acentos medidos pela letra base). */
export function largura(texto: string, tam: number, negrito = false) {
  const tabela = negrito ? NEGRITO : NORMAL;
  let soma = 0;
  for (const ch of texto.normalize("NFD")) {
    const c = ch.charCodeAt(0);
    if (c >= 0x300 && c <= 0x36f) continue; // acento combinado
    soma += c >= 32 && c <= 126 ? tabela[c - 32] : 556;
  }
  return (soma / 1000) * tam * PT_MM;
}

const altura = (tam: number) => tam * PT_MM;

/** Quebra o texto em até `maxLinhas` linhas de `w` mm; a última ganha "…" se sobrar texto. */
export function quebrar(texto: string, w: number, tam: number, negrito: boolean, maxLinhas: number) {
  const fila = texto.trim().split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  while (fila.length && linhas.length < maxLinhas) {
    const palavra = fila[0];
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (largura(tentativa, tam, negrito) <= w) {
      atual = tentativa;
      fila.shift();
    } else if (atual) {
      linhas.push(atual);
      atual = "";
    } else {
      // Palavra maior que a linha: corta no que cabe.
      let p = palavra;
      while (p.length > 1 && largura(p, tam, negrito) > w) p = p.slice(0, -1);
      linhas.push(p);
      fila[0] = palavra.slice(p.length);
    }
  }
  if (atual && linhas.length < maxLinhas) {
    linhas.push(atual);
    atual = "";
  }
  const sobrou = Boolean(atual) || fila.length > 0;
  if (sobrou && linhas.length) {
    let ultima = linhas[linhas.length - 1];
    while (ultima.length > 1 && largura(`${ultima}…`, tam, negrito) > w) ultima = ultima.slice(0, -1);
    linhas[linhas.length - 1] = `${ultima.trimEnd()}…`;
  }
  return { linhas, coube: !sobrou };
}

export type Desenho = { ops: Op[]; omitidos: string[] };

/** Etiqueta de validade. */
export function desenharEtiqueta(
  d: DadosEtiqueta,
  w: number,
  h: number,
  campos: CamposEtiqueta,
): Desenho {
  // Sobrando espaço, aumenta a letra enquanto tudo continua cabendo.
  for (const escala of [1.5, 1.4, 1.3, 1.2, 1.1]) {
    const r = tentar(d, w, h, campos, escala);
    if (r && !r.omitidos.length) return r;
  }
  // Senão, tamanho cheio, reduzindo a letra até o essencial caber.
  for (const escala of [1, 0.9, 0.8, 0.7, 0.6]) {
    const r = tentar(d, w, h, campos, escala);
    if (r) return r;
  }
  return tentar(d, w, h, campos, 0.5, true)!;
}

function tentar(
  d: DadosEtiqueta,
  w: number,
  h: number,
  campos: CamposEtiqueta,
  escala: number,
  forcar = false,
): Desenho | null {
  const pad = Math.min(2.5, Math.max(1.2, Math.min(w, h) * 0.05));
  const base = Math.min(h / 40, w / 55, 1.6);
  const tamNome = Math.max(6, Math.min(14, 11 * base) * escala);
  const tamData = Math.max(7, Math.min(16, 13 * base) * escala);
  const tamPeq = Math.max(4.5, Math.min(8, 6.2 * base) * escala);
  const gap = Math.max(0.5, 0.9 * base * escala);

  const ops: Op[] = [];
  const omitidos: string[] = [];
  const larguraToda = w - 2 * pad;

  // QR no canto de cima, à direita (só se sobrar largura para o texto).
  let qrLado = 0;
  if (campos.qr && d.qr) {
    qrLado = Math.min(h - 2 * pad - altura(tamPeq) - gap, w * 0.32, 24);
    if (qrLado < 9 || larguraToda - qrLado - 1.5 < 18) qrLado = 0;
    else ops.push({ t: "qr", x: w - pad - qrLado, y: pad, lado: qrLado, conteudo: d.qr });
  }
  const qrFim = qrLado ? pad + qrLado : 0;
  const larguraEm = (topo: number) => (qrLado && topo < qrFim ? larguraToda - qrLado - 1.5 : larguraToda);

  // Rodapé: responsável, sempre embaixo.
  const rodape = altura(tamPeq);
  const limite = h - pad - rodape - gap;

  let y = pad;
  // Nome (até 2 linhas, encolhe antes de cortar).
  let tam = tamNome;
  let nome = quebrar(d.nome, larguraEm(y), tam, true, 2);
  while (!nome.coube && tam > 6) {
    tam -= 0.5;
    nome = quebrar(d.nome, larguraEm(y), tam, true, 2);
  }
  for (const linha of nome.linhas) {
    y += altura(tam);
    ops.push({ t: "texto", x: pad, y, tam, negrito: true, texto: linha });
    y += altura(tam) * 0.18;
  }
  y += gap * 0.6;
  ops.push({ t: "linha", x1: pad, y1: y, x2: pad + larguraEm(y), y2: y });
  y += gap;

  // Validade: rótulo pequeno com a hora + data grande.
  y += altura(tamPeq);
  ops.push({ t: "texto", x: pad, y, tam: tamPeq, negrito: false, texto: `VALIDADE  ${horaCurta(d.validadeEm)}` });
  y += gap * 0.5 + altura(tamData);
  ops.push({ t: "texto", x: pad, y, tam: tamData, negrito: true, texto: dataCurta(d.validadeEm) });
  if (y > limite && !forcar) return null;

  // Opcionais, na ordem de importância. Cada um devolve as linhas para a largura livre ou null (não cabe).
  type Opcional = { nome: string; linhas: (lw: number) => string[] | null };
  const umaLinha = (texto: string) => (lw: number) => (largura(texto, tamPeq) <= lw ? [texto] : null);
  const opcionais: Opcional[] = [];
  const conserv = CONSERVACAO[d.conservacao].rotulo;
  const manip = `Manip. ${dataHoraCurta(d.manipuladoEm)}`;
  if (campos.manipulacao && campos.conservacao) {
    const junto = `${conserv} · ${manip}`;
    opcionais.push({ nome: "Manipulação", linhas: (lw) => (largura(junto, tamPeq) <= lw ? [junto] : umaLinha(manip)(lw)) });
    // Conservação na linha de baixo só quando não coube junto.
    opcionais.push({
      nome: "Conservação",
      linhas: (lw) => (ops.some((o) => o.t === "texto" && o.texto.startsWith(conserv)) ? [] : umaLinha(conserv)(lw)),
    });
  } else if (campos.manipulacao) opcionais.push({ nome: "Manipulação", linhas: umaLinha(manip) });
  else if (campos.conservacao) opcionais.push({ nome: "Conservação", linhas: umaLinha(conserv) });
  if (campos.lote && (d.lote || d.quantidade)) {
    const partes = [d.lote && `Lote ${d.lote}`, d.quantidade && `Qtd. ${d.quantidade}`].filter(Boolean);
    opcionais.push({ nome: "Lote e quantidade", linhas: umaLinha(partes.join(" · ")) });
  }
  if (campos.instrucao && d.instrucao) {
    const instrucao = d.instrucao;
    opcionais.push({ nome: "Instrução", linhas: (lw) => quebrar(instrucao, lw, tamPeq, false, 2).linhas });
  }

  y += gap * 0.8;
  const passoLinha = altura(tamPeq) + gap * 0.45;
  for (const o of opcionais) {
    const linhas = o.linhas(larguraEm(y));
    if (linhas && !linhas.length) continue;
    if (!linhas || y + linhas.length * passoLinha > limite + 0.01) {
      omitidos.push(o.nome);
      continue;
    }
    for (const texto of linhas) {
      y += altura(tamPeq);
      ops.push({ t: "texto", x: pad, y, tam: tamPeq, negrito: false, texto });
      y += gap * 0.45;
    }
  }

  const resp = quebrar(`Resp.: ${d.responsavel}`, larguraToda, tamPeq, false, 1).linhas[0];
  ops.push({ t: "texto", x: pad, y: h - pad, tam: tamPeq, negrito: false, texto: resp });
  return { ops, omitidos };
}

/** TAG de posição: só o nome, o maior possível, centralizado. */
export function desenharTag(nome: string, w: number, h: number): Desenho {
  const pad = Math.min(2.5, Math.max(1.2, Math.min(w, h) * 0.06));
  let tam = Math.min(60, (h - 2 * pad) / PT_MM);
  let r = quebrar(nome, w - 2 * pad, tam, true, 1);
  while (tam > 6) {
    r = quebrar(nome, w - 2 * pad, tam, true, 1);
    if (r.coube) break;
    // Duas linhas só sem cortar palavras.
    const inteiras = nome.split(/\s+/).every((p) => largura(p, tam, true) <= w - 2 * pad);
    const duas = quebrar(nome, w - 2 * pad, tam, true, 2);
    if (inteiras && duas.coube && altura(tam) * 2.25 <= h - 2 * pad) {
      r = duas;
      break;
    }
    tam -= 1;
  }
  const alturaTotal = r.linhas.length * altura(tam) + (r.linhas.length - 1) * altura(tam) * 0.25;
  let y = (h - alturaTotal) / 2;
  const ops: Op[] = r.linhas.map((linha) => {
    y += altura(tam);
    const op: Op = { t: "texto", x: w / 2, y: y - altura(tam) * 0.06, tam, negrito: true, texto: linha, alinhar: "center" };
    y += altura(tam) * 0.25;
    return op;
  });
  return { ops, omitidos: [] };
}
