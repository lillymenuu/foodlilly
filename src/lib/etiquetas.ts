/**
 * Etiquetas de validade (servidor e navegador): papel, campos impressos, conservação e validade.
 */

export type Conservacao = "ambiente" | "resfriado" | "congelado";

export const CONSERVACAO: Record<Conservacao, { rotulo: string; instrucao: string }> = {
  ambiente: { rotulo: "Ambiente", instrucao: "Manter em local seco e arejado" },
  resfriado: { rotulo: "Resfriado", instrucao: "Manter sob refrigeração" },
  congelado: { rotulo: "Congelado", instrucao: "Manter congelado" },
};
export const ORDEM_CONSERVACAO: Conservacao[] = ["ambiente", "resfriado", "congelado"];

/** Campos opcionais da etiqueta (nome, validade e responsável sempre saem). */
export type CamposEtiqueta = {
  manipulacao: boolean;
  conservacao: boolean;
  lote: boolean;
  instrucao: boolean;
  qr: boolean;
};

export type ConfigEtiquetas = {
  /** Uma etiqueta, em mm. */
  largura: number;
  altura: number;
  /** Etiquetas lado a lado na bobina. */
  colunas: number;
  /** Espaço em branco entre as colunas, em mm. */
  vaoColunas: number;
  campos: CamposEtiqueta;
};

export const CONFIG_PADRAO: ConfigEtiquetas = {
  largura: 60,
  altura: 40,
  colunas: 1,
  vaoColunas: 3,
  campos: { manipulacao: true, conservacao: true, lote: false, instrucao: true, qr: true },
};

/** Junta a configuração salva com o padrão (campos novos ganham o valor padrão). */
export function configCompleta(c: Partial<ConfigEtiquetas> | null | undefined): ConfigEtiquetas {
  return {
    ...CONFIG_PADRAO,
    ...c,
    campos: { ...CONFIG_PADRAO.campos, ...c?.campos },
  };
}

export const LIMITES_PAPEL = { min: 20, max: 150, colunasMax: 4, vaoMax: 10 };

export const TAMANHOS: { largura: number; altura: number; dica: string }[] = [
  { largura: 60, altura: 40, dica: "A mais usada em cozinhas e balanças" },
  { largura: 40, altura: 60, dica: "Etiqueta completa em pé" },
  { largura: 50, altura: 30, dica: "Potes e GNs pequenos" },
  { largura: 80, altura: 40, dica: "Nome longo, letra maior" },
  { largura: 40, altura: 25, dica: "Só nome e validade" },
  { largura: 50, altura: 25, dica: "Só nome e validade" },
  { largura: 60, altura: 30, dica: "Sacos e embalagens a vácuo" },
  { largura: 40, altura: 40, dica: "Tampas de pote" },
  { largura: 70, altura: 40, dica: "Bobinas de 70 mm (Argox, Elgin)" },
  { largura: 62, altura: 29, dica: "Brother QL (DK-11209)" },
  { largura: 100, altura: 50, dica: "Caixas e bandejas" },
  { largura: 100, altura: 60, dica: "Caixas grandes, tudo legível" },
];

/** Horas -> { dias, horas }. */
export const separarHoras = (h: number | null) =>
  h == null ? { dias: null, horas: null } : { dias: Math.floor(h / 24), horas: h % 24 };

/** "2 dias e 3 h", "12 h", "30 dias". */
export function textoPrazo(h: number) {
  const { dias, horas } = separarHoras(h);
  const partes = [];
  if (dias) partes.push(`${dias} ${dias === 1 ? "dia" : "dias"}`);
  if (horas) partes.push(`${horas} h`);
  return partes.join(" e ") || "0 h";
}

/** Validade = manipulação + prazo (em horas). */
export const somarHoras = (inicio: Date, horas: number) => new Date(inicio.getTime() + horas * 3_600_000);

const FUSO = "America/Sao_Paulo";

/** "13/12/2026" no horário de Brasília. */
export const dataCurta = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

/** "22:50" no horário de Brasília. */
export const horaCurta = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(d);

/** "13/12/26 22:50". */
export const dataHoraCurta = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(d)
    .replace(",", "");

/** Valor de um <input type="datetime-local"> (horário de Brasília) -> Date. */
export function deDataHoraLocal(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  // Brasília não tem horário de verão desde 2019: UTC−3 fixo.
  return new Date(`${v}:00-03:00`);
}

/** Date -> valor de <input type="datetime-local"> no horário de Brasília. */
export function paraDataHoraLocal(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: FUSO,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Dados de uma etiqueta de validade, prontos para desenhar. */
export type DadosEtiqueta = {
  nome: string;
  conservacao: Conservacao;
  manipuladoEm: Date;
  validadeEm: Date;
  responsavel: string;
  lote?: string | null;
  quantidade?: string | null;
  instrucao?: string | null;
  /** Endereço do QR de rastreio (null = sem QR). */
  qr?: string | null;
};
