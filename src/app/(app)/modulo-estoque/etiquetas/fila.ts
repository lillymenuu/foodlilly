/**
 * Fila de impressão (só no navegador) e o desenho de cada item no papel configurado.
 */
import QRCode from "qrcode";

import type { ConfigEtiquetas, Conservacao } from "@/lib/etiquetas";

import { desenharEtiqueta, desenharTag, type Desenho } from "./desenho";

export type ItemFila = {
  chave: string;
  tipo: "validade" | "tag";
  produtoId: string | null;
  /** Reimpressão de uma etiqueta do histórico (não grava de novo). */
  emitidaId: string | null;
  nome: string;
  conservacao: Conservacao;
  /** ISO. */
  manipuladoEm: string;
  validadeEm: string;
  responsavel: string;
  lote: string | null;
  quantidade: string | null;
  instrucao: string | null;
  copias: number;
};

export const COPIAS_MAX = 500;

/** Desenho de um item (`qr` = endereço do rastreio, ou null). */
export function desenhoDoItem(item: ItemFila, config: ConfigEtiquetas, qr: string | null): Desenho {
  if (item.tipo === "tag") return desenharTag(item.nome, config.largura, config.altura);
  return desenharEtiqueta(
    {
      nome: item.nome,
      conservacao: item.conservacao,
      manipuladoEm: new Date(item.manipuladoEm),
      validadeEm: new Date(item.validadeEm),
      responsavel: item.responsavel,
      lote: item.lote,
      quantidade: item.quantidade,
      instrucao: item.instrucao,
      qr,
    },
    config.largura,
    config.altura,
    config.campos,
  );
}

/** Módulos do QR com 1 módulo de margem: lista de quadrados escuros (linha, coluna) e o lado em módulos. */
export function modulosQr(conteudo: string) {
  const { modules } = QRCode.create(conteudo, { errorCorrectionLevel: "M" });
  const escuros: [number, number][] = [];
  for (let l = 0; l < modules.size; l++)
    for (let c = 0; c < modules.size; c++) if (modules.get(l, c)) escuros.push([l + 1, c + 1]);
  return { lado: modules.size + 2, escuros };
}

/** Linhas da bobina: `colunas` etiquetas por linha (a última pode ficar incompleta). */
export function emLinhas<T>(etiquetas: T[], colunas: number) {
  const linhas: T[][] = [];
  for (let i = 0; i < etiquetas.length; i += colunas) linhas.push(etiquetas.slice(i, i + colunas));
  return linhas;
}

export const larguraBobina = (c: ConfigEtiquetas) => c.colunas * c.largura + (c.colunas - 1) * c.vaoColunas;

export const totalEtiquetas = (fila: ItemFila[]) => fila.reduce((s, i) => s + i.copias, 0);
