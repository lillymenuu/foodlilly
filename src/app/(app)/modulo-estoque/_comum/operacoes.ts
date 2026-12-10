import "server-only";

import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { db } from "@/db";
import {
  estoqueItens,
  estoqueLotes,
  estoqueMovimentos,
  fichaItens,
  fichas,
  funcionarios,
  insumos,
  MODOS_MINIMO,
  negocios,
  posicoesEstoque,
} from "@/db/schema";
import { errosPorCampo, type ResultadoSalvar } from "@/lib/validacao";

import { carregarTudo } from "../../modulo-precificacao/receitas/dados";
import { volumeAproveitavel } from "../../modulo-precificacao/insumos/tipos";

import { formatarQtd, hojeBr, type TipoMovimento, type Unidade } from "./tipos";

const id = z.uuid();
const FALHA: ResultadoSalvar = {
  ok: false,
  mensagem: "Não foi possível salvar. Tente novamente.",
};
const NAO_ENCONTRADO: ResultadoSalvar = {
  ok: false,
  mensagem: "Item não encontrado no estoque. Recarregue a página.",
};
const invalido = (erro: z.ZodError): ResultadoSalvar => ({
  ok: false,
  mensagem: "Confira os campos destacados.",
  erros: errosPorCampo(erro),
});
const duplicado = (erro: unknown) =>
  String(
    (erro as { cause?: { code?: string } })?.cause?.code ??
      (erro as { code?: string })?.code,
  ) === "23505";

const EPS = 1e-9;
const arred3 = (n: number) => Math.round(n * 1000) / 1000;

const quantidade = z
  .number({ error: "Informe a quantidade." })
  .positive("A quantidade deve ser maior que zero.")
  .max(100_000_000, "Quantidade muito grande.");
const limite = z.number().min(0, "Não pode ser negativo.").max(100_000_000).nullable();
const dataMov = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .refine((d) => d >= "2000-01-01" && d <= hojeBr(), "Use uma data até hoje.");
const responsaveis = z.array(id).max(20).default([]);

// ------------------------------------------------------------ Conferências

async function itemDoNegocio(negocioId: string, itemId: string) {
  if (!id.safeParse(itemId).success) return undefined;
  const [item] = await db
    .select()
    .from(estoqueItens)
    .where(and(eq(estoqueItens.id, itemId), eq(estoqueItens.negocioId, negocioId)))
    .limit(1);
  return item;
}

/** Confere se a posição (quando informada) é do negócio. */
async function posicaoValida(negocioId: string, posicaoId: string | null) {
  if (!posicaoId) return true;
  const [p] = await db
    .select({ id: posicoesEstoque.id })
    .from(posicoesEstoque)
    .where(and(eq(posicoesEstoque.id, posicaoId), eq(posicoesEstoque.negocioId, negocioId)))
    .limit(1);
  return Boolean(p);
}

/** Mantém só os funcionários do negócio. */
async function responsaveisValidos(negocioId: string, ids: string[]) {
  if (!ids.length) return [];
  const linhas = await db
    .select({ id: funcionarios.id })
    .from(funcionarios)
    .where(and(eq(funcionarios.negocioId, negocioId), inArray(funcionarios.id, ids)));
  return linhas.map((l) => l.id);
}

/** Lotes com saldo, do mais antigo para o mais novo (FIFO). */
function lotesComSaldo(itemId: string) {
  return db
    .select()
    .from(estoqueLotes)
    .where(and(eq(estoqueLotes.itemId, itemId), gt(estoqueLotes.quantidade, 0)))
    .orderBy(asc(estoqueLotes.entradaEm), asc(estoqueLotes.criadoEm));
}

// ------------------------------------------------------------ Posições

export async function criarPosicaoOp(
  negocioId: string,
  nome: string,
): Promise<ResultadoSalvar & { posicao?: { id: string; nome: string } }> {
  const r = z
    .string()
    .trim()
    .min(1, "Informe o nome da posição.")
    .max(50, "Use no máximo 50 caracteres.")
    .safeParse(nome);
  if (!r.success) return { ok: false, mensagem: r.error.issues[0].message };
  try {
    const novoId = crypto.randomUUID();
    await db.batch([
      // Garante o negócio (como garantirNegocioQuery, sem depender do Next aqui).
      db.insert(negocios).values({ id: negocioId, nome: "Meu negócio" }).onConflictDoNothing(),
      db.insert(posicoesEstoque).values({ id: novoId, negocioId, nome: r.data }),
    ]);
    return { ok: true, posicao: { id: novoId, nome: r.data } };
  } catch (erro) {
    if (duplicado(erro)) return { ok: false, mensagem: "Já existe uma posição com esse nome." };
    console.error("Erro ao criar posição", erro);
    return FALHA;
  }
}

const nomePosicao = z
  .string()
  .trim()
  .min(1, "Informe o nome da posição.")
  .max(50, "Use no máximo 50 caracteres.");

export async function renomearPosicaoOp(
  negocioId: string,
  posicaoId: string,
  nome: string,
): Promise<ResultadoSalvar> {
  const r = nomePosicao.safeParse(nome);
  if (!r.success) return { ok: false, mensagem: r.error.issues[0].message, erros: { nome: r.error.issues[0].message } };
  if (!id.safeParse(posicaoId).success || !(await posicaoValida(negocioId, posicaoId)))
    return { ok: false, mensagem: "Posição não encontrada. Recarregue a página." };
  try {
    await db
      .update(posicoesEstoque)
      .set({ nome: r.data })
      .where(and(eq(posicoesEstoque.id, posicaoId), eq(posicoesEstoque.negocioId, negocioId)));
  } catch (erro) {
    if (duplicado(erro))
      return { ok: false, mensagem: "Já existe uma posição com esse nome.", erros: { nome: "Use outro nome." } };
    console.error("Erro ao renomear posição", erro);
    return FALHA;
  }
  return { ok: true };
}

/** Exclui a posição: lotes e itens que estavam nela ficam sem posição (set null). */
export async function excluirPosicaoOp(negocioId: string, posicaoId: string): Promise<ResultadoSalvar> {
  if (!id.safeParse(posicaoId).success) return { ok: false, mensagem: "Posição não encontrada." };
  try {
    await db
      .delete(posicoesEstoque)
      .where(and(eq(posicoesEstoque.id, posicaoId), eq(posicoesEstoque.negocioId, negocioId)));
  } catch (erro) {
    console.error("Erro ao excluir posição", erro);
    return { ok: false, mensagem: "Não foi possível excluir. Tente novamente." };
  }
  return { ok: true };
}

// ------------------------------------------------------------ Cadastro no estoque

export const esquemaCadastro = z
  .object({
    /** Um dos dois: insumo (Estoque de insumos) ou ficha (Estoque de preparações). */
    insumoId: id.optional(),
    fichaId: id.optional(),
    posicaoId: id.nullable(),
    minimoModo: z.enum(MODOS_MINIMO),
    estoqueMinimo: limite,
    pontoPedido: limite,
  })
  .refine(
    (d) =>
      d.minimoModo !== "manual" ||
      d.estoqueMinimo == null ||
      d.pontoPedido == null ||
      d.pontoPedido >= d.estoqueMinimo,
    { path: ["pontoPedido"], message: "Use um valor maior ou igual ao mínimo." },
  )
  .refine((d) => Boolean(d.insumoId) !== Boolean(d.fichaId), {
    path: ["insumoId"],
    message: "Item inválido.",
  });

/** Ficha do negócio (massa/recheio no Estoque de preparações; produto no de produtos). */
async function fichaDoNegocio(negocioId: string, fichaId: string) {
  const [f] = await db
    .select({ id: fichas.id, nome: fichas.nome, rendimento: fichas.rendimento })
    .from(fichas)
    .where(and(eq(fichas.id, fichaId), eq(fichas.negocioId, negocioId)))
    .limit(1);
  return f;
}

export async function salvarCadastroOp(
  negocioId: string,
  dados: z.input<typeof esquemaCadastro>,
): Promise<ResultadoSalvar> {
  const r = esquemaCadastro.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const d = r.data;

  if (d.insumoId) {
    const [insumo] = await db
      .select({ id: insumos.id })
      .from(insumos)
      .where(and(eq(insumos.id, d.insumoId), eq(insumos.negocioId, negocioId)))
      .limit(1);
    if (!insumo) return { ok: false, mensagem: "Insumo não encontrado. Recarregue a página." };
  } else if (!(await fichaDoNegocio(negocioId, d.fichaId!)))
    return { ok: false, mensagem: "Receita não encontrada. Recarregue a página." };
  if (!(await posicaoValida(negocioId, d.posicaoId)))
    return { ok: false, mensagem: "Posição não encontrada.", erros: { posicaoId: "Escolha outra posição." } };

  const campos = {
    posicaoId: d.posicaoId,
    minimoModo: d.minimoModo,
    estoqueMinimo: d.estoqueMinimo,
    pontoPedido: d.pontoPedido,
    atualizadoEm: new Date(),
  };
  try {
    await db
      .insert(estoqueItens)
      .values({ negocioId, insumoId: d.insumoId ?? null, fichaId: d.fichaId ?? null, ...campos })
      .onConflictDoUpdate({
        target: d.insumoId ? estoqueItens.insumoId : estoqueItens.fichaId,
        set: campos,
        // Só atualiza se o item for deste negócio (insumo/ficha já conferidos acima).
        setWhere: eq(estoqueItens.negocioId, negocioId),
      });
  } catch (erro) {
    console.error("Erro ao salvar cadastro do estoque", erro);
    return FALHA;
  }
  return { ok: true };
}

export async function removerOp(negocioId: string, itemId: string): Promise<ResultadoSalvar> {
  const item = await itemDoNegocio(negocioId, itemId);
  if (!item) return NAO_ENCONTRADO;
  try {
    // Lotes e movimentações saem junto (cascade). O insumo continua no Precificar.
    await db
      .delete(estoqueItens)
      .where(and(eq(estoqueItens.id, itemId), eq(estoqueItens.negocioId, negocioId)));
  } catch (erro) {
    console.error("Erro ao remover do estoque", erro);
    return { ok: false, mensagem: "Não foi possível remover. Tente novamente." };
  }
  return { ok: true };
}

// ------------------------------------------------------------ Entrada

export const esquemaEntrada = z
  .object({
    itemId: id,
    tipo: z.enum(["compra", "ajuste_entrada"]),
    data: dataMov,
    quantidade,
    custoUnitario: z.number().min(0, "Não pode ser negativo.").max(1_000_000).nullable(),
    lote: z.string().trim().max(40, "Use no máximo 40 caracteres.").nullable(),
    validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").nullable(),
    posicaoId: id.nullable(),
    responsaveis,
  })
  .refine((d) => d.tipo !== "compra" || d.custoUnitario != null, {
    path: ["custoUnitario"],
    message: "Informe o preço unitário.",
  });

export async function entradaOp(
  negocioId: string,
  dados: z.input<typeof esquemaEntrada>,
): Promise<ResultadoSalvar> {
  const r = esquemaEntrada.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const d = r.data;
  const item = await itemDoNegocio(negocioId, d.itemId);
  if (!item) return NAO_ENCONTRADO;
  if (!(await posicaoValida(negocioId, d.posicaoId)))
    return { ok: false, mensagem: "Posição não encontrada.", erros: { posicaoId: "Escolha outra posição." } };

  let custo = d.custoUnitario ?? 0;
  if (d.tipo === "ajuste_entrada") {
    // Ajuste entra pelo custo médio atual (ou, sem saldo, pelo preço do insumo).
    const lotes = await lotesComSaldo(item.id);
    const qtd = lotes.reduce((s, l) => s + l.quantidade, 0);
    if (qtd > EPS) custo = lotes.reduce((s, l) => s + l.quantidade * l.custoUnitario, 0) / qtd;
    else if (item.insumoId) {
      const [insumo] = await db
        .select({ volume: insumos.volume, custo: insumos.custo })
        .from(insumos)
        .where(eq(insumos.id, item.insumoId));
      custo = insumo && insumo.volume > 0 ? insumo.custo / insumo.volume : 0;
    }
  }

  const loteId = crypto.randomUUID();
  const pessoas = await responsaveisValidos(negocioId, d.responsaveis);
  try {
    await db.batch([
      db.insert(estoqueLotes).values({
        id: loteId,
        negocioId,
        itemId: item.id,
        posicaoId: d.posicaoId,
        lote: d.lote || null,
        validade: d.validade,
        quantidade: arred3(d.quantidade),
        custoUnitario: custo,
        entradaEm: d.data,
      }),
      db.insert(estoqueMovimentos).values({
        negocioId,
        itemId: item.id,
        loteId,
        tipo: d.tipo,
        quantidade: arred3(d.quantidade),
        custoUnitario: custo,
        data: d.data,
        posicaoDestinoId: d.posicaoId,
        responsaveis: pessoas,
      }),
    ]);
  } catch (erro) {
    console.error("Erro ao registrar entrada", erro);
    return FALHA;
  }
  return { ok: true };
}

// ------------------------------------------------------------ Baixa

export const esquemaBaixa = z.object({
  itemId: id,
  tipo: z.enum(["uso", "perda", "vencimento", "ajuste_saida"]),
  data: dataMov,
  quantidade,
  /** Manual: baixa só deste lote; null = automático (FIFO). */
  loteId: id.nullable(),
  responsaveis,
  /** Produtos: número do pedido (opcional), guardado na observação. */
  pedido: z.string().trim().max(40, "Use no máximo 40 caracteres.").nullish(),
  observacao: z.string().trim().max(500, "Use no máximo 500 caracteres.").nullish(),
});

export async function baixaOp(
  negocioId: string,
  dados: z.input<typeof esquemaBaixa>,
): Promise<ResultadoSalvar> {
  const r = esquemaBaixa.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const d = r.data;
  const item = await itemDoNegocio(negocioId, d.itemId);
  if (!item) return NAO_ENCONTRADO;

  const lotes = (await lotesComSaldo(item.id)).filter((l) => !d.loteId || l.id === d.loteId);
  if (d.loteId && !lotes.length)
    return { ok: false, mensagem: "Lote sem saldo. Escolha outro.", erros: { loteId: "Escolha outro lote." } };
  const disponivel = lotes.reduce((s, l) => s + l.quantidade, 0);
  if (d.quantidade > disponivel + EPS)
    return {
      ok: false,
      mensagem: "Quantidade maior que o disponível.",
      erros: { quantidade: `Disponível: ${formatarQtd(disponivel)}.` },
    };

  const pessoas = await responsaveisValidos(negocioId, d.responsaveis);
  const observacao =
    [d.pedido ? `Pedido ${d.pedido}` : null, d.observacao || null].filter(Boolean).join(" · ") || null;
  const consultas = consumir(lotes, d.quantidade).flatMap(({ lote, usar }) => [
    db
      .update(estoqueLotes)
      .set({ quantidade: sql`greatest(${estoqueLotes.quantidade} - ${usar}, 0)` })
      .where(eq(estoqueLotes.id, lote.id)),
    db.insert(estoqueMovimentos).values({
      negocioId,
      itemId: item.id,
      loteId: lote.id,
      tipo: d.tipo as TipoMovimento,
      quantidade: usar,
      custoUnitario: lote.custoUnitario,
      data: d.data,
      posicaoOrigemId: lote.posicaoId,
      responsaveis: pessoas,
      observacao,
    }),
  ]);
  try {
    await db.batch(consultas as [(typeof consultas)[number], ...typeof consultas]);
  } catch (erro) {
    console.error("Erro ao registrar baixa", erro);
    return FALHA;
  }
  return { ok: true };
}

/** Quanto tirar de cada lote, na ordem dada, para somar `total`. */
function consumir<L extends { quantidade: number }>(lotes: L[], total: number) {
  const partes: { lote: L; usar: number; inteiro: boolean }[] = [];
  let restante = arred3(total);
  for (const lote of lotes) {
    if (restante <= EPS) break;
    const usar = arred3(Math.min(restante, lote.quantidade));
    if (usar <= 0) continue;
    partes.push({ lote, usar, inteiro: usar >= lote.quantidade - EPS });
    restante = arred3(restante - usar);
  }
  return partes;
}

// ------------------------------------------------------------ Transferência

export const esquemaTransferencia = z
  .object({
    itemId: id,
    /** null = "Sem posição". */
    origemId: id.nullable(),
    destinoId: id.nullable(),
    quantidade,
    data: dataMov,
    responsaveis,
  })
  .refine((d) => d.origemId !== d.destinoId, {
    path: ["destinoId"],
    message: "Escolha uma posição diferente da origem.",
  });

export async function transferirOp(
  negocioId: string,
  dados: z.input<typeof esquemaTransferencia>,
): Promise<ResultadoSalvar> {
  const r = esquemaTransferencia.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const d = r.data;
  const item = await itemDoNegocio(negocioId, d.itemId);
  if (!item) return NAO_ENCONTRADO;
  if (!(await posicaoValida(negocioId, d.destinoId)))
    return { ok: false, mensagem: "Posição não encontrada.", erros: { destinoId: "Escolha outra posição." } };

  const lotes = (await lotesComSaldo(item.id)).filter(
    (l) => (l.posicaoId ?? null) === d.origemId,
  );
  const disponivel = lotes.reduce((s, l) => s + l.quantidade, 0);
  if (d.quantidade > disponivel + EPS)
    return {
      ok: false,
      mensagem: "Quantidade maior que a da origem.",
      erros: { quantidade: `Na origem: ${formatarQtd(disponivel)}.` },
    };

  const pessoas = await responsaveisValidos(negocioId, d.responsaveis);
  const consultas = consumir(lotes, d.quantidade).flatMap(({ lote, usar, inteiro }) => {
    // Lote inteiro só muda de lugar; parte dele vira um lote novo no destino.
    const destinoLoteId = inteiro ? lote.id : crypto.randomUUID();
    return [
      inteiro
        ? db
            .update(estoqueLotes)
            .set({ posicaoId: d.destinoId })
            .where(eq(estoqueLotes.id, lote.id))
        : db
            .update(estoqueLotes)
            .set({ quantidade: sql`greatest(${estoqueLotes.quantidade} - ${usar}, 0)` })
            .where(eq(estoqueLotes.id, lote.id)),
      ...(inteiro
        ? []
        : [
            db.insert(estoqueLotes).values({
              id: destinoLoteId,
              negocioId,
              itemId: item.id,
              posicaoId: d.destinoId,
              lote: lote.lote,
              validade: lote.validade,
              quantidade: usar,
              custoUnitario: lote.custoUnitario,
              entradaEm: lote.entradaEm,
            }),
          ]),
      db.insert(estoqueMovimentos).values({
        negocioId,
        itemId: item.id,
        loteId: destinoLoteId,
        tipo: "transferencia" as const,
        quantidade: usar,
        custoUnitario: lote.custoUnitario,
        data: d.data,
        posicaoOrigemId: d.origemId,
        posicaoDestinoId: d.destinoId,
        responsaveis: pessoas,
      }),
    ];
  });
  try {
    await db.batch(consultas as [(typeof consultas)[number], ...typeof consultas]);
  } catch (erro) {
    console.error("Erro ao transferir", erro);
    return FALHA;
  }
  return { ok: true };
}

// ------------------------------------------------------------ Histórico

export type MovimentoLista = {
  id: string;
  tipo: TipoMovimento;
  quantidade: number;
  custoUnitario: number;
  data: string;
  lote: string | null;
  origem: string | null;
  destino: string | null;
  responsaveis: string[];
  observacao: string | null;
};

/** Últimas movimentações de um item (para o modal de detalhes). */
export async function movimentosOp(negocioId: string, itemId: string): Promise<MovimentoLista[]> {
  const item = await itemDoNegocio(negocioId, itemId);
  if (!item) return [];
  const [movs, posicoes, pessoas] = await Promise.all([
    db
      .select({
        id: estoqueMovimentos.id,
        tipo: estoqueMovimentos.tipo,
        quantidade: estoqueMovimentos.quantidade,
        custoUnitario: estoqueMovimentos.custoUnitario,
        data: estoqueMovimentos.data,
        lote: estoqueLotes.lote,
        origemId: estoqueMovimentos.posicaoOrigemId,
        destinoId: estoqueMovimentos.posicaoDestinoId,
        responsaveis: estoqueMovimentos.responsaveis,
        observacao: estoqueMovimentos.observacao,
      })
      .from(estoqueMovimentos)
      .leftJoin(estoqueLotes, eq(estoqueLotes.id, estoqueMovimentos.loteId))
      .where(eq(estoqueMovimentos.itemId, item.id))
      .orderBy(desc(estoqueMovimentos.data), desc(estoqueMovimentos.criadoEm))
      .limit(50),
    db
      .select({ id: posicoesEstoque.id, nome: posicoesEstoque.nome })
      .from(posicoesEstoque)
      .where(eq(posicoesEstoque.negocioId, negocioId)),
    db
      .select({ id: funcionarios.id, nome: funcionarios.nome })
      .from(funcionarios)
      .where(eq(funcionarios.negocioId, negocioId)),
  ]);
  const nomePos = new Map(posicoes.map((p) => [p.id, p.nome]));
  const nomePessoa = new Map(pessoas.map((p) => [p.id, p.nome]));
  return movs.map((m) => ({
    id: m.id,
    tipo: m.tipo,
    quantidade: m.quantidade,
    custoUnitario: m.custoUnitario,
    data: m.data,
    lote: m.lote,
    origem: m.origemId ? (nomePos.get(m.origemId) ?? null) : null,
    destino: m.destinoId ? (nomePos.get(m.destinoId) ?? null) : null,
    responsaveis: m.responsaveis.flatMap((r) => nomePessoa.get(r) ?? []),
    observacao: m.observacao,
  }));
}

// ------------------------------------------------------------ Produção (preparações)

export const esquemaProducao = z.object({
  fichaId: id,
  data: dataMov,
  /** Em unidades da preparação (rendimento da ficha). */
  quantidade,
  /** Vazio = código automático. */
  lote: z.string().trim().max(40, "Use no máximo 40 caracteres.").nullable(),
  validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").nullable(),
  posicaoId: id.nullable(),
  responsaveis,
  observacao: z.string().trim().max(500, "Use no máximo 500 caracteres.").nullable(),
});

export type InsumoBaixado = {
  /** Estoque de onde saiu: insumos, preparações (receita vinculada) ou produtos. */
  origem: "insumo" | "preparacao" | "produto";
  nome: string;
  unidade: Unidade;
  /** Quanto saiu do estoque. */
  quantidade: number;
  /** Quanto a receita pedia além do saldo (não baixado). */
  faltou: number;
};

export type ResumoProducao = {
  quantidade: number;
  lote: string;
  baixados: InsumoBaixado[];
  /** Insumos da ficha que não estão no Estoque de insumos (nada baixado). */
  foraDoEstoque: string[];
  /** Receitas/produtos vinculados em gramas sem peso total (não dá para converter em unidades). */
  semPeso: string[];
};

/** Código automático do lote: P + AAMMDD-HHMM (horário de Brasília). */
export function codigoLoteAutomatico(agora = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(agora)
      .map((x) => [x.type, x.value]),
  );
  return `P${p.year}${p.month}${p.day}-${p.hour}${p.minute}`;
}

/**
 * Registra a produção de uma massa, recheio ou produto: cria o lote da preparação (custo = custo
 * por unidade da ficha) e baixa por FIFO os ingredientes e embalagens da ficha que
 * estão no Estoque de insumos (quantidade da ficha ÷ aproveitamento × unidades ÷ rendimento)
 * e as receitas/produtos vinculados dos estoques de preparações e de produtos, em unidades
 * (em gramas: gramas ÷ peso total × rendimento), até o saldo de cada um.
 */
export async function producaoOp(
  negocioId: string,
  dados: z.input<typeof esquemaProducao>,
): Promise<ResultadoSalvar & { resumo?: ResumoProducao }> {
  const r = esquemaProducao.safeParse(dados);
  if (!r.success) return invalido(r.error);
  const d = r.data;
  const ficha = await fichaDoNegocio(negocioId, d.fichaId);
  if (!ficha) return { ok: false, mensagem: "Receita não encontrada. Recarregue a página." };
  if (!(await posicaoValida(negocioId, d.posicaoId)))
    return { ok: false, mensagem: "Posição não encontrada.", erros: { posicaoId: "Escolha outra posição." } };

  const ref = alias(fichas, "ref");
  const [{ resultados }, usados, vinculadas, pessoas] = await Promise.all([
    carregarTudo(negocioId),
    db
      .select({
        insumoId: fichaItens.insumoId,
        quantidade: fichaItens.quantidade,
        nome: insumos.nome,
        unidade: insumos.unidade,
        volume: insumos.volume,
        perda: insumos.perda,
        itemId: estoqueItens.id,
      })
      .from(fichaItens)
      .innerJoin(insumos, eq(insumos.id, fichaItens.insumoId))
      .leftJoin(estoqueItens, eq(estoqueItens.insumoId, insumos.id))
      .where(
        and(
          eq(fichaItens.fichaId, ficha.id),
          inArray(fichaItens.tipo, ["ingrediente", "embalagem"]),
          eq(insumos.negocioId, negocioId),
        ),
      )
      .orderBy(asc(fichaItens.ordem)),
    db
      .select({
        fichaId: ref.id,
        tipo: ref.tipo,
        quantidade: fichaItens.quantidade,
        emUnidades: fichaItens.emUnidades,
        nome: ref.nome,
        rendimento: ref.rendimento,
        pesoTotalG: ref.pesoTotalG,
        itemId: estoqueItens.id,
      })
      .from(fichaItens)
      .innerJoin(ref, eq(ref.id, fichaItens.fichaRefId))
      .leftJoin(estoqueItens, eq(estoqueItens.fichaId, ref.id))
      .where(
        and(
          eq(fichaItens.fichaId, ficha.id),
          inArray(fichaItens.tipo, ["receita", "produto"]),
          eq(ref.negocioId, negocioId),
        ),
      )
      .orderBy(asc(fichaItens.ordem)),
    responsaveisValidos(negocioId, d.responsaveis),
  ]);
  const custo = resultados.get(ficha.id)?.custoPorcao ?? 0;
  const fator = d.quantidade / (ficha.rendimento > 0 ? ficha.rendimento : 1);

  // Quanto de cada insumo e de cada receita vinculada (o mesmo em duas linhas soma).
  type Componente = {
    origem: InsumoBaixado["origem"];
    nome: string;
    unidade: Unidade;
    itemId: string | null;
    total: number;
  };
  const componentes = new Map<string, Componente>();
  const somar = (chave: string, c: Omit<Componente, "total">, qtd: number) =>
    componentes.set(chave, { ...c, total: (componentes.get(chave)?.total ?? 0) + qtd });
  for (const u of usados) {
    if (!u.insumoId) continue;
    const aproveitavel = volumeAproveitavel(u.volume, u.perda);
    const bruto = aproveitavel > 0 ? (u.quantidade * u.volume) / aproveitavel : u.quantidade;
    somar(`i:${u.insumoId}`, { origem: "insumo", nome: u.nome, unidade: u.unidade, itemId: u.itemId }, bruto * fator);
  }
  const semPeso: string[] = [];
  for (const v of vinculadas) {
    // Unidades da receita vinculada para 1 produção completa desta ficha.
    const unidades = v.emUnidades
      ? v.quantidade
      : v.pesoTotalG && v.pesoTotalG > 0
        ? (v.quantidade / v.pesoTotalG) * v.rendimento
        : null;
    if (unidades == null) {
      if (!semPeso.includes(v.nome)) semPeso.push(v.nome);
      continue;
    }
    somar(`f:${v.fichaId}`, { origem: v.tipo === "produto" ? "produto" : "preparacao", nome: v.nome, unidade: "unidade", itemId: v.itemId }, unidades * fator);
  }
  const lista = [...componentes.values()];
  // Receita/produto vinculado sem estoque aparece como "faltou" (é produzido aqui mesmo).
  const semItem = lista.filter((c) => !c.itemId && c.origem !== "insumo");
  const noEstoque = lista.filter((c) => c.itemId);
  const lotesPorItem = await Promise.all(noEstoque.map((i) => lotesComSaldo(i.itemId!)));

  const codigo = d.lote || codigoLoteAutomatico();
  const loteId = crypto.randomUUID();
  const itemId = crypto.randomUUID();
  const baixados: InsumoBaixado[] = [];
  const consultasInsumos = noEstoque.flatMap((ins, k) => {
    const lotes = lotesPorItem[k];
    const total = arred3(ins.total);
    const disponivel = lotes.reduce((s, l) => s + l.quantidade, 0);
    const partes = consumir(lotes, Math.min(total, disponivel));
    const saiu = arred3(partes.reduce((s, p) => s + p.usar, 0));
    baixados.push({
      origem: ins.origem,
      nome: ins.nome,
      unidade: ins.unidade,
      quantidade: saiu,
      faltou: Math.max(arred3(total - saiu), 0),
    });
    return partes.flatMap(({ lote, usar }) => [
      db
        .update(estoqueLotes)
        .set({ quantidade: sql`greatest(${estoqueLotes.quantidade} - ${usar}, 0)` })
        .where(eq(estoqueLotes.id, lote.id)),
      db.insert(estoqueMovimentos).values({
        negocioId,
        itemId: ins.itemId!,
        loteId: lote.id,
        tipo: "consumo_producao" as const,
        quantidade: usar,
        custoUnitario: lote.custoUnitario,
        data: d.data,
        posicaoOrigemId: lote.posicaoId,
        responsaveis: pessoas,
        observacao: `Produção de ${formatarQtd(d.quantidade)} un. de ${ficha.nome} (lote ${codigo})`,
      }),
    ]);
  });

  for (const c of semItem)
    baixados.push({ origem: c.origem, nome: c.nome, unidade: c.unidade, quantidade: 0, faltou: arred3(c.total) });

  try {
    // O item da preparação é criado na primeira produção; depois só ganha lotes.
    await db
      .insert(estoqueItens)
      .values({ id: itemId, negocioId, fichaId: ficha.id, posicaoId: d.posicaoId })
      .onConflictDoNothing({ target: estoqueItens.fichaId });
    const [item] = await db
      .select({ id: estoqueItens.id })
      .from(estoqueItens)
      .where(and(eq(estoqueItens.fichaId, ficha.id), eq(estoqueItens.negocioId, negocioId)))
      .limit(1);
    if (!item) return FALHA;
    await db.batch([
      db.insert(estoqueLotes).values({
        id: loteId,
        negocioId,
        itemId: item.id,
        posicaoId: d.posicaoId,
        lote: codigo,
        validade: d.validade,
        quantidade: arred3(d.quantidade),
        custoUnitario: custo,
        entradaEm: d.data,
      }),
      db.insert(estoqueMovimentos).values({
        negocioId,
        itemId: item.id,
        loteId,
        tipo: "producao",
        quantidade: arred3(d.quantidade),
        custoUnitario: custo,
        data: d.data,
        posicaoDestinoId: d.posicaoId,
        responsaveis: pessoas,
        observacao: d.observacao || null,
      }),
      ...consultasInsumos,
    ]);
  } catch (erro) {
    console.error("Erro ao registrar produção", erro);
    return FALHA;
  }
  return {
    ok: true,
    resumo: {
      quantidade: arred3(d.quantidade),
      lote: codigo,
      baixados,
      foraDoEstoque: lista.filter((c) => !c.itemId && c.origem === "insumo").map((c) => c.nome),
      semPeso,
    },
  };
}
