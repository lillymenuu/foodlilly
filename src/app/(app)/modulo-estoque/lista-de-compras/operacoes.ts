import "server-only";

import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { insumos, listaComprasItens } from "@/db/schema";
import { errosPorCampo, type ResultadoSalvar } from "@/lib/validacao";

import { carregarCadastros } from "../_comum/dados";
import { entradaOp, salvarCadastroOp } from "../_comum/operacoes";
import { hojeBr } from "../_comum/tipos";

const id = z.uuid();
type Falha = { ok: false; mensagem: string };
const FALHA: Falha = { ok: false, mensagem: "Não foi possível salvar. Tente novamente." };
const NAO_ENCONTRADO: Falha = {
  ok: false,
  mensagem: "Item não encontrado. Recarregue a página.",
};
const invalido = (erro: z.ZodError): Falha & { erros: Record<string, string> } => ({
  ok: false,
  mensagem: "Confira os campos destacados.",
  erros: errosPorCampo(erro),
});

async function insumoDoNegocio(negocioId: string, insumoId: string) {
  if (!id.safeParse(insumoId).success) return undefined;
  const [i] = await db
    .select({ id: insumos.id, volume: insumos.volume, custo: insumos.custo })
    .from(insumos)
    .where(and(eq(insumos.id, insumoId), eq(insumos.negocioId, negocioId)))
    .limit(1);
  return i;
}

// ------------------------------------------------------------ Escolhas da lista

export const esquemaEscolha = z.object({
  insumoId: id,
  comprado: z.boolean().optional(),
  /** null = volta para a quantidade sugerida. */
  embalagens: z.number().positive("Use uma quantidade maior que zero.").max(100_000).nullable().optional(),
  removido: z.boolean().optional(),
  incluido: z.boolean().optional(),
});

/** Grava (ou atualiza) a escolha do cliente sobre um insumo da lista. */
export async function salvarEscolhaOp(
  negocioId: string,
  dados: z.input<typeof esquemaEscolha>,
): Promise<ResultadoSalvar> {
  const r = esquemaEscolha.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const { insumoId, ...campos } = r.data;
  if (!(await insumoDoNegocio(negocioId, insumoId))) return NAO_ENCONTRADO;
  const valores = Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== undefined));
  try {
    await db
      .insert(listaComprasItens)
      .values({ negocioId, insumoId, ...valores })
      .onConflictDoUpdate({
        target: [listaComprasItens.negocioId, listaComprasItens.insumoId],
        targetWhere: sql`${listaComprasItens.insumoId} is not null`,
        set: { ...valores, atualizadoEm: new Date() },
      });
  } catch (erro) {
    console.error("Erro ao salvar item da lista de compras", erro);
    return FALHA;
  }
  return { ok: true };
}

export const esquemaAvulso = z.object({
  nome: z.string().trim().min(1, "Informe o nome do item.").max(80, "Use no máximo 80 caracteres."),
  detalhe: z.string().trim().max(60, "Use no máximo 60 caracteres.").nullish(),
});

/** Item avulso, fora do estoque (ex.: papel toalha). */
export async function criarAvulsoOp(
  negocioId: string,
  dados: z.input<typeof esquemaAvulso>,
): Promise<ResultadoSalvar> {
  const r = esquemaAvulso.safeParse(dados);
  if (!r.success) return invalido(r.error);
  try {
    await db.insert(listaComprasItens).values({ negocioId, nome: r.data.nome, detalhe: r.data.detalhe || null });
  } catch (erro) {
    console.error("Erro ao criar item avulso", erro);
    return FALHA;
  }
  return { ok: true };
}

/** Marca, desmarca ou exclui um item avulso. */
export async function avulsoOp(
  negocioId: string,
  escolhaId: string,
  acao: { comprado: boolean } | "excluir",
): Promise<ResultadoSalvar> {
  if (!id.safeParse(escolhaId).success) return NAO_ENCONTRADO;
  const onde = and(
    eq(listaComprasItens.id, escolhaId),
    eq(listaComprasItens.negocioId, negocioId),
    isNull(listaComprasItens.insumoId),
  );
  try {
    const linhas =
      acao === "excluir"
        ? await db.delete(listaComprasItens).where(onde).returning({ id: listaComprasItens.id })
        : await db
            .update(listaComprasItens)
            .set({ comprado: acao.comprado, atualizadoEm: new Date() })
            .where(onde)
            .returning({ id: listaComprasItens.id });
    if (!linhas.length) return NAO_ENCONTRADO;
  } catch (erro) {
    console.error("Erro no item avulso", erro);
    return FALHA;
  }
  return { ok: true };
}

/** Recomeça a lista: apaga marcações, ajustes, removidos e avulsos. */
export async function recomecarOp(negocioId: string): Promise<ResultadoSalvar> {
  try {
    await db.delete(listaComprasItens).where(eq(listaComprasItens.negocioId, negocioId));
  } catch (erro) {
    console.error("Erro ao recomeçar a lista", erro);
    return FALHA;
  }
  return { ok: true };
}

// ------------------------------------------------------------ Concluir

export const esquemaConcluir = z.object({
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
    .refine((d) => d >= "2000-01-01" && d <= hojeBr(), "Use uma data até hoje."),
  /** undefined = posição padrão de cada item; null = sem posição. */
  posicaoId: id.nullable().optional(),
  responsaveis: z.array(id).max(20).default([]),
  atualizarPrecos: z.boolean().default(false),
  itens: z
    .array(
      z.object({
        insumoId: id,
        embalagens: z.number().positive("Informe a quantidade.").max(100_000),
        /** Preço pago por embalagem. */
        preco: z.number().min(0, "Não pode ser negativo.").max(1_000_000),
        validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").nullable(),
      }),
    )
    .max(300),
  /** Avulsos marcados (só saem da lista). */
  avulsos: z.array(id).max(300).default([]),
});

export type ResultadoConcluir =
  | { ok: true; registrados: number; total: number; falhas: string[] }
  | { ok: false; mensagem: string; erros?: Record<string, string> };

/**
 * Registra as compras no estoque (uma entrada "compra" por insumo, em lote novo) e tira da
 * lista o que foi registrado. Insumo sem cadastro no estoque ganha o cadastro na hora.
 * O Neon HTTP não tem transação: cada entrada é independente e as que falharem ficam na lista.
 */
export async function concluirComprasOp(
  negocioId: string,
  dados: z.input<typeof esquemaConcluir>,
): Promise<ResultadoConcluir> {
  const r = esquemaConcluir.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const d = r.data;
  if (!d.itens.length && !d.avulsos.length) return { ok: false, mensagem: "Marque ao menos um item como comprado." };

  const ids = [...new Set(d.itens.map((i) => i.insumoId))];
  const doNegocio = ids.length
    ? await db
        .select({ id: insumos.id, nome: insumos.nome, volume: insumos.volume, custo: insumos.custo })
        .from(insumos)
        .where(and(eq(insumos.negocioId, negocioId), inArray(insumos.id, ids)))
    : [];
  const porId = new Map(doNegocio.map((i) => [i.id, i]));
  if (porId.size !== ids.length) return NAO_ENCONTRADO;

  let cadastros = await carregarCadastros(negocioId, "insumo");
  const faltando = ids.filter((i) => !cadastros.has(i));
  for (const insumoId of faltando) {
    await salvarCadastroOp(negocioId, {
      insumoId,
      posicaoId: null,
      minimoModo: "manual",
      estoqueMinimo: null,
      pontoPedido: null,
    });
  }
  if (faltando.length) cadastros = await carregarCadastros(negocioId, "insumo");

  const registrados: string[] = [];
  const falhas: string[] = [];
  let total = 0;
  for (const item of d.itens) {
    const insumo = porId.get(item.insumoId)!;
    const cadastro = cadastros.get(item.insumoId);
    const volume = insumo.volume > 0 ? insumo.volume : 1;
    const res = cadastro
      ? await entradaOp(negocioId, {
          itemId: cadastro.itemId,
          tipo: "compra",
          data: d.data,
          quantidade: item.embalagens * volume,
          custoUnitario: item.preco / volume,
          lote: null,
          validade: item.validade,
          posicaoId: d.posicaoId === undefined ? cadastro.posicaoId : d.posicaoId,
          responsaveis: d.responsaveis,
        })
      : FALHA;
    if (!res.ok) {
      falhas.push(insumo.nome);
      continue;
    }
    registrados.push(item.insumoId);
    total += item.embalagens * item.preco;
    if (d.atualizarPrecos && insumo.volume > 0 && Math.abs(item.preco - insumo.custo) > 0.004) {
      await db
        .update(insumos)
        .set({ custo: Math.round(item.preco * 100) / 100, atualizadoEm: new Date() })
        .where(and(eq(insumos.id, item.insumoId), eq(insumos.negocioId, negocioId)));
    }
  }

  try {
    if (registrados.length)
      await db
        .delete(listaComprasItens)
        .where(
          and(
            eq(listaComprasItens.negocioId, negocioId),
            isNotNull(listaComprasItens.insumoId),
            inArray(listaComprasItens.insumoId, registrados),
          ),
        );
    if (d.avulsos.length)
      await db
        .delete(listaComprasItens)
        .where(
          and(
            eq(listaComprasItens.negocioId, negocioId),
            isNull(listaComprasItens.insumoId),
            inArray(listaComprasItens.id, d.avulsos),
          ),
        );
  } catch (erro) {
    console.error("Erro ao limpar a lista de compras", erro);
  }

  return { ok: true, registrados: registrados.length, total, falhas };
}
