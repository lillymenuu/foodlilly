/**
 * Leitura do QR Code de cupons fiscais (NFC-e, modelo 65; aceita também NF-e, 55).
 * Puro: usado no navegador (leitura) e no servidor (conferência).
 *
 * Chave de acesso (44 dígitos): cUF(2) AAMM(4) CNPJ(14) modelo(2) série(3)
 * número(9) tipo de emissão(1) código(8) dígito verificador(1).
 *
 * Formatos do QR:
 * - v2/v3 online:  <url>?p=CHAVE|versão|ambiente|...            (sem valor nem dia)
 * - v2 offline:    <url>?p=CHAVE|2|ambiente|DIA|VALOR|...       (com dia e valor)
 * - v1 (antigo):   <url>?chNFe=CHAVE&...&dhEmi=<hex>&vNF=VALOR  (com data e valor)
 */

const UFS: Record<string, string> = {
  "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO",
  "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL",
  "28": "SE", "29": "BA", "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR",
  "42": "SC", "43": "RS", "50": "MS", "51": "MT", "52": "GO", "53": "DF",
};

export type InfoChave = {
  chave: string;
  uf: string;
  /** AAAA-MM da emissão. */
  mes: string;
  /** CNPJ do emitente (14 caracteres; pode ter letras no CNPJ alfanumérico). */
  cnpj: string;
  modelo: "65" | "55";
  serie: number;
  numero: number;
};

export type CupomLido = InfoChave & {
  /** Endereço de consulta na SEFAZ (quando veio do QR). */
  url: string | null;
  /** Valor total, quando o QR traz (offline e v1). */
  valor: number | null;
  /** Data da emissão AAAA-MM-DD, quando o QR traz. */
  data: string | null;
};

/** Dígito verificador da chave (módulo 11, pesos 2 a 9 da direita para a esquerda). */
function digitoChave(base43: string) {
  let soma = 0;
  let peso = 2;
  for (let i = base43.length - 1; i >= 0; i--) {
    soma += Number(base43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** Confere a chave e separa as partes; `null` se não for uma chave de nota válida. */
export function infoChave(chave: string): InfoChave | null {
  if (!/^\d{44}$/.test(chave)) return null;
  if (digitoChave(chave.slice(0, 43)) !== Number(chave[43])) return null;
  const uf = UFS[chave.slice(0, 2)];
  const modelo = chave.slice(20, 22);
  const mm = Number(chave.slice(4, 6));
  if (!uf || (modelo !== "65" && modelo !== "55") || mm < 1 || mm > 12) return null;
  return {
    chave,
    uf,
    mes: `20${chave.slice(2, 4)}-${chave.slice(4, 6)}`,
    cnpj: chave.slice(6, 20),
    modelo,
    serie: Number(chave.slice(22, 25)),
    numero: Number(chave.slice(25, 34)),
  };
}

const numero = (v: string | null | undefined) => {
  if (!v || !/^\d+(\.\d{1,2})?$/.test(v.trim())) return null;
  const n = Number(v);
  return n > 0 ? n : null;
};

function hexParaTexto(hex: string) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2) return null;
  let t = "";
  for (let i = 0; i < hex.length; i += 2) t += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
  return t;
}

/**
 * Lê o texto do QR Code (ou a chave digitada, com ou sem espaços).
 * `null` quando não é de uma nota fiscal.
 */
export function lerCupom(texto: string): CupomLido | null {
  const bruto = texto.trim();
  if (!bruto) return null;

  // Chave digitada (ou QR só com a chave).
  const soDigitos = bruto.replace(/[\s.-]/g, "");
  if (/^\d{44}$/.test(soDigitos)) {
    const info = infoChave(soDigitos);
    return info && { ...info, url: null, valor: null, data: null };
  }

  let url: URL | null = null;
  try {
    url = new URL(bruto);
  } catch {
    url = null;
  }
  const ehHttp = url && (url.protocol === "https:" || url.protocol === "http:");
  let chave: string | null = null;
  let valor: number | null = null;
  let data: string | null = null;

  const p = url?.searchParams.get("p");
  if (p) {
    const campos = p.split("|");
    chave = campos[0]?.replace(/\D/g, "") ?? null;
    // Offline: CHAVE|versão|ambiente|DIA|VALOR|...
    if (campos.length >= 6 && /^\d{1,2}$/.test(campos[3] ?? "")) {
      valor = numero(campos[4]);
      const dia = Number(campos[3]);
      if (chave && dia >= 1 && dia <= 31) data = `20${chave.slice(2, 4)}-${chave.slice(4, 6)}-${String(dia).padStart(2, "0")}`;
    }
  } else if (url?.searchParams.get("chNFe")) {
    chave = url.searchParams.get("chNFe")!.replace(/\D/g, "");
    valor = numero(url.searchParams.get("vNF"));
    const dh = url.searchParams.get("dhEmi");
    const iso = dh ? hexParaTexto(dh) : null;
    if (iso && /^\d{4}-\d{2}-\d{2}/.test(iso)) data = iso.slice(0, 10);
  } else {
    chave = bruto.match(/\d{44}/)?.[0] ?? null;
  }

  const info = chave ? infoChave(chave) : null;
  if (!info) return null;
  // A data do QR só vale se for do mês da chave.
  if (data && !data.startsWith(info.mes)) data = null;
  return { ...info, url: ehHttp ? bruto : null, valor, data };
}

/** Chave em grupos de 4 (como vem impressa no cupom). */
export const chaveFormatada = (chave: string) => chave.replace(/(\d{4})(?=\d)/g, "$1 ");

/** CNPJ com máscara (00.000.000/0000-00). */
export const cnpjFormatado = (c: string) =>
  c.length === 14 ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}` : c;
