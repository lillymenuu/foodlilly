import "server-only";

import { AwsClient } from "aws4fetch";

/*
 * Fotos no Cloudflare R2 (API compatível com o S3).
 * Variáveis (no .env.local e na Vercel): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
 * R2_SECRET_ACCESS_KEY, R2_BUCKET e R2_PUBLIC_URL (endereço público do bucket:
 * o r2.dev ou um domínio próprio). Sem elas, o envio de fotos fica desligado.
 *
 * O envio passa pelo servidor (a foto já chega reduzida pelo navegador, ~200 KB):
 * assim o bucket não precisa de CORS e o servidor confere o arquivo.
 */

type Config = {
  conta: string;
  chave: string;
  segredo: string;
  bucket: string;
  publica: string;
};

function config(): Config | null {
  const {
    R2_ACCOUNT_ID: conta,
    R2_ACCESS_KEY_ID: chave,
    R2_SECRET_ACCESS_KEY: segredo,
    R2_BUCKET: bucket,
    R2_PUBLIC_URL: publica,
  } = process.env;
  if (!conta || !chave || !segredo || !bucket || !publica) return null;
  return { conta, chave, segredo, bucket, publica: publica.replace(/\/+$/, "") };
}

export const r2Configurado = () => config() !== null;

/** Endereço público da foto (nulo sem foto ou sem o R2 configurado). */
export function urlPublica(caminho: string | null | undefined) {
  if (!caminho) return null;
  const c = config();
  return c ? `${c.publica}/${caminho}` : null;
}

let cliente: AwsClient | null = null;
function conectar(c: Config) {
  cliente ??= new AwsClient({
    accessKeyId: c.chave,
    secretAccessKey: c.segredo,
    service: "s3",
    region: "auto",
  });
  return cliente;
}

const endereco = (c: Config, caminho: string) =>
  `https://${c.conta}.r2.cloudflarestorage.com/${c.bucket}/${caminho
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

/** Grava o arquivo. Cada envio tem caminho novo, por isso o cache pode ser longo. */
export async function enviarObjeto(
  caminho: string,
  corpo: ArrayBuffer,
  tipo: string,
) {
  const c = config();
  if (!c) throw new Error("R2 não configurado");
  const resposta = await conectar(c).fetch(endereco(c, caminho), {
    method: "PUT",
    body: corpo,
    headers: {
      "Content-Type": tipo,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
  if (!resposta.ok)
    throw new Error(`R2 recusou o envio (${resposta.status}): ${await resposta.text()}`);
}

/** Apaga o arquivo. Falhas só vão para o log: um arquivo órfão não atrapalha o cliente. */
export async function apagarObjeto(caminho: string | null | undefined) {
  const c = config();
  if (!caminho || !c) return;
  try {
    const resposta = await conectar(c).fetch(endereco(c, caminho), {
      method: "DELETE",
    });
    if (!resposta.ok && resposta.status !== 404)
      console.error("R2: não apagou", caminho, resposta.status);
  } catch (erro) {
    console.error("R2: erro ao apagar", caminho, erro);
  }
}

/** Formatos aceitos, conferidos pelos primeiros bytes (não pelo nome do arquivo). */
export function tipoDaImagem(bytes: Uint8Array) {
  const ascii = (inicio: number, fim: number) =>
    String.fromCharCode(...bytes.subarray(inicio, fim));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
    return { tipo: "image/webp", extensao: "webp" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { tipo: "image/jpeg", extensao: "jpg" };
  if (ascii(1, 4) === "PNG") return { tipo: "image/png", extensao: "png" };
  return null;
}

/** Tamanho máximo que o servidor aceita (a foto já vem reduzida pelo navegador). */
export const TAMANHO_MAXIMO_FOTO = 1.5 * 1024 * 1024;

/**
 * Confere a foto enviada (campo "foto" do FormData: tamanho e formato pelos bytes)
 * e grava em `<pasta>/<uuid>.<ext>`. Devolve o caminho gravado ou o motivo da recusa.
 */
export async function receberFoto(
  dados: FormData,
  pasta: string,
): Promise<{ ok: true; caminho: string } | { ok: false; mensagem: string }> {
  if (!r2Configurado())
    return {
      ok: false,
      mensagem: "O envio de fotos ainda não foi configurado no sistema.",
    };
  const arquivo = dados.get("foto");
  if (!(arquivo instanceof File) || arquivo.size === 0)
    return { ok: false, mensagem: "Escolha uma foto." };
  if (arquivo.size > TAMANHO_MAXIMO_FOTO)
    return { ok: false, mensagem: "A foto é grande demais. Tente outra." };
  const corpo = await arquivo.arrayBuffer();
  const formato = tipoDaImagem(new Uint8Array(corpo.slice(0, 16)));
  if (!formato)
    return {
      ok: false,
      mensagem: "Formato não aceito. Use uma foto JPG, PNG ou WebP.",
    };
  const caminho = `${pasta}/${crypto.randomUUID()}.${formato.extensao}`;
  try {
    await enviarObjeto(caminho, corpo, formato.tipo);
  } catch (erro) {
    console.error("Erro ao enviar foto", erro);
    return {
      ok: false,
      mensagem: "Não foi possível enviar a foto. Tente novamente.",
    };
  }
  return { ok: true, caminho };
}

/**
 * Foto do usuário (`usuarios.imagem`): caminho no R2 (enviada pelo Perfil) ou
 * endereço completo (foto da conta Google).
 */
export function fotoDoUsuario(imagem: string | null | undefined) {
  if (!imagem) return null;
  return /^https?:\/\//.test(imagem) ? imagem : urlPublica(imagem);
}

/** Apaga a foto do usuário só quando ela está no R2 (a do Google não é nossa). */
export const apagarFotoDoUsuario = (imagem: string | null | undefined) =>
  imagem && !/^https?:\/\//.test(imagem) ? apagarObjeto(imagem) : undefined;
