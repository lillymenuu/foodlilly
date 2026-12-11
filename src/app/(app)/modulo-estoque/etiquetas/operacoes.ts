import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { etiquetasEmitidas, etiquetasProdutos, fichas, negocios } from "@/db/schema";
import { LIMITES_PAPEL, type ConfigEtiquetas } from "@/lib/etiquetas";
import { errosPorCampo, type ResultadoSalvar } from "@/lib/validacao";

const id = z.uuid();
const conservacao = z.enum(["ambiente", "resfriado", "congelado"]);
type Falha = { ok: false; mensagem: string; erros?: Record<string, string> };
const FALHA: Falha = { ok: false, mensagem: "Não foi possível salvar. Tente novamente." };
const NAO_ENCONTRADO: Falha = { ok: false, mensagem: "Produto não encontrado. Recarregue a página." };
const invalido = (erro: z.ZodError): Falha => ({
  ok: false,
  mensagem: "Confira os campos destacados.",
  erros: errosPorCampo(erro),
});
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres.`)
    .nullish()
    .transform((v) => v || null);
// Prazo em horas: até 2 anos.
const prazo = z.number().int().min(1, "Use um prazo maior que zero.").max(17_520, "Use até 730 dias.").nullable();

// ------------------------------------------------------------ Produtos

export const esquemaProduto = z.object({
  id: id.optional(),
  nome: z.string().trim().max(120, "Use até 120 caracteres.").optional(),
  conservacao,
  prazoAmbienteH: prazo,
  prazoResfriadoH: prazo,
  prazoCongeladoH: prazo,
  instrucao: textoOpcional(160),
});

/** Cria um produto avulso ou edita um produto (o nome de quem vem do Precificar não muda aqui). */
export async function salvarProdutoOp(
  negocioId: string,
  dados: z.input<typeof esquemaProduto>,
): Promise<ResultadoSalvar> {
  const r = esquemaProduto.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const { id: produtoId, nome, ...campos } = r.data;
  try {
    if (!produtoId) {
      if (!nome) return { ok: false, mensagem: "Confira os campos destacados.", erros: { nome: "Informe o nome." } };
      await db.insert(etiquetasProdutos).values({ negocioId, nome, ...campos });
      return { ok: true };
    }
    const [atual] = await db
      .select({ fichaId: etiquetasProdutos.fichaId })
      .from(etiquetasProdutos)
      .where(and(eq(etiquetasProdutos.id, produtoId), eq(etiquetasProdutos.negocioId, negocioId)));
    if (!atual) return NAO_ENCONTRADO;
    if (!atual.fichaId && !nome) {
      return { ok: false, mensagem: "Confira os campos destacados.", erros: { nome: "Informe o nome." } };
    }
    await db
      .update(etiquetasProdutos)
      .set({ ...campos, ...(atual.fichaId ? {} : { nome }) })
      .where(and(eq(etiquetasProdutos.id, produtoId), eq(etiquetasProdutos.negocioId, negocioId)));
    return { ok: true };
  } catch {
    return FALHA;
  }
}

export async function excluirProdutoOp(negocioId: string, produtoId: string): Promise<ResultadoSalvar> {
  if (!id.safeParse(produtoId).success) return NAO_ENCONTRADO;
  try {
    const apagados = await db
      .delete(etiquetasProdutos)
      .where(and(eq(etiquetasProdutos.id, produtoId), eq(etiquetasProdutos.negocioId, negocioId)))
      .returning({ id: etiquetasProdutos.id });
    return apagados.length ? { ok: true } : NAO_ENCONTRADO;
  } catch {
    return FALHA;
  }
}

/** Traz fichas do Precificar como produtos de etiqueta (as já trazidas são ignoradas). */
export async function importarFichasOp(
  negocioId: string,
  fichaIds: string[],
): Promise<{ ok: true; importados: number } | Falha> {
  const r = z.array(id).min(1, "Escolha ao menos um item.").max(1000).safeParse(fichaIds);
  if (!r.success) return { ok: false, mensagem: "Escolha ao menos um item." };
  try {
    const doNegocio = await db
      .select({ id: fichas.id })
      .from(fichas)
      .where(and(eq(fichas.negocioId, negocioId), inArray(fichas.id, r.data)));
    if (!doNegocio.length) return { ok: false, mensagem: "Itens não encontrados. Recarregue a página." };
    const novos = await db
      .insert(etiquetasProdutos)
      .values(doNegocio.map((f) => ({ negocioId, fichaId: f.id })))
      .onConflictDoNothing()
      .returning({ id: etiquetasProdutos.id });
    return { ok: true, importados: novos.length };
  } catch {
    return FALHA;
  }
}

// ------------------------------------------------------------ Configurações

export const esquemaConfig = z.object({
  largura: z.number().min(LIMITES_PAPEL.min).max(LIMITES_PAPEL.max),
  altura: z.number().min(LIMITES_PAPEL.min).max(LIMITES_PAPEL.max),
  colunas: z.number().int().min(1).max(LIMITES_PAPEL.colunasMax),
  vaoColunas: z.number().min(0).max(LIMITES_PAPEL.vaoMax),
  campos: z.object({
    manipulacao: z.boolean(),
    conservacao: z.boolean(),
    lote: z.boolean(),
    instrucao: z.boolean(),
    qr: z.boolean(),
  }),
});

export async function salvarConfigOp(negocioId: string, dados: ConfigEtiquetas): Promise<ResultadoSalvar> {
  const r = esquemaConfig.safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Confira as medidas do papel." };
  try {
    await db.update(negocios).set({ etiquetasConfig: r.data }).where(eq(negocios.id, negocioId));
    return { ok: true };
  } catch {
    return FALHA;
  }
}

// ------------------------------------------------------------ Emissão

const esquemaEmissao = z
  .object({
    produtoId: id.nullable(),
    nome: z.string().trim().min(1).max(120),
    conservacao,
    manipuladoEm: z.iso.datetime({ offset: true }),
    validadeEm: z.iso.datetime({ offset: true }),
    responsavel: z.string().trim().min(1).max(80),
    lote: textoOpcional(40),
    quantidade: textoOpcional(40),
    instrucao: textoOpcional(160),
    copias: z.number().int().min(1).max(500),
  })
  .refine((e) => new Date(e.validadeEm) > new Date(e.manipuladoEm), "A validade deve ser depois da manipulação.");

export const esquemaEmissoes = z.array(esquemaEmissao).min(1).max(200);

/** Grava as etiquetas que vão ser impressas (histórico) e devolve os ids, na mesma ordem, para o QR. */
export async function registrarEmissaoOp(
  negocioId: string,
  dados: z.input<typeof esquemaEmissoes>,
): Promise<{ ok: true; ids: string[] } | Falha> {
  const r = esquemaEmissoes.safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Confira os dados das etiquetas da fila." };
  try {
    const produtoIds = [...new Set(r.data.map((e) => e.produtoId).filter((v): v is string => Boolean(v)))];
    const produtos = produtoIds.length
      ? await db
          .select({ id: etiquetasProdutos.id, fichaId: etiquetasProdutos.fichaId })
          .from(etiquetasProdutos)
          .where(and(eq(etiquetasProdutos.negocioId, negocioId), inArray(etiquetasProdutos.id, produtoIds)))
      : [];
    const fichaDe = new Map(produtos.map((p) => [p.id, p.fichaId]));
    const ids: string[] = [];
    // Uma por vez: a ordem dos ids precisa bater com a da fila.
    for (const e of r.data) {
      const doNegocio = e.produtoId != null && fichaDe.has(e.produtoId);
      const [nova] = await db
        .insert(etiquetasEmitidas)
        .values({
          negocioId,
          produtoId: doNegocio ? e.produtoId : null,
          fichaId: doNegocio ? (fichaDe.get(e.produtoId!) ?? null) : null,
          nome: e.nome,
          conservacao: e.conservacao,
          manipuladoEm: new Date(e.manipuladoEm),
          validadeEm: new Date(e.validadeEm),
          responsavel: e.responsavel,
          lote: e.lote,
          quantidade: e.quantidade,
          instrucao: e.instrucao,
          copias: e.copias,
        })
        .returning({ id: etiquetasEmitidas.id });
      ids.push(nova.id);
    }
    return { ok: true, ids };
  } catch {
    return FALHA;
  }
}
