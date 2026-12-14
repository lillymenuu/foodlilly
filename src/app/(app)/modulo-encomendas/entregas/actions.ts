"use server";

import { and, eq, inArray, isNull, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import {
  acertosEntregador,
  bairrosEntrega,
  encomendaEventos,
  encomendas,
  entregadores,
  entregasAvulsas,
  MODOS_ENTREGADOR,
  negocios,
} from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";
import { formatarMoeda } from "@/lib/numero-br";
import { apagarObjeto, r2Configurado, receberFoto, urlPublica } from "@/lib/r2";
import { errosPorCampo, type ResultadoSalvar } from "@/lib/validacao";

import { carregarContextoEntrega } from "../_comum/dados";
import { entregasParaAcerto, situacaoAcerto } from "../_comum/entregas";
import { LIMITES } from "../_comum/tipos";

const FALHA = { ok: false as const, mensagem: "Não foi possível salvar. Tente novamente." };
const SEM_ENCOMENDA = { ok: false as const, mensagem: "Encomenda não encontrada. Ela pode ter sido excluída." };

const id = z.uuid();
const valor = z.number().min(0, "Valor inválido.").max(LIMITES.valor, "Valor muito alto.");
const textoOpcional = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`);
const dataIso = z.iso.date({ error: "Data inválida." });

/** Código de violação de índice único do Postgres. */
const duplicado = (e: unknown) =>
  ((e as { cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code) === "23505";

// ------------------------------------------------------------------ Entregadores

const esquemaEntregador = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(LIMITES.nome, "Nome muito longo."),
  telefone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => !v || (v.length >= 10 && v.length <= 13), "Telefone inválido."),
  modo: z.enum(MODOS_ENTREGADOR),
  valorEntrega: valor,
  diaria: valor,
  observacao: textoOpcional(300),
  ativo: z.boolean(),
});
export type DadosEntregador = z.input<typeof esquemaEntregador>;

export async function salvarEntregador(dados: DadosEntregador, entregadorId?: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaEntregador.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  const d = v.data;
  const colunas = {
    nome: d.nome,
    telefone: d.telefone || null,
    modo: d.modo,
    valorEntrega: d.valorEntrega,
    diaria: d.modo === "diaria" ? d.diaria : 0,
    observacao: d.observacao || null,
    ativo: d.ativo,
  };
  try {
    if (entregadorId) {
      const r = await db
        .update(entregadores)
        .set(colunas)
        .where(and(eq(entregadores.id, entregadorId), eq(entregadores.negocioId, negocioId)))
        .returning({ id: entregadores.id });
      if (!r.length) return { ok: false, mensagem: "Entregador não encontrado." };
    } else {
      await db.insert(entregadores).values({ ...colunas, negocioId });
    }
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao salvar entregador", e);
    return FALHA;
  }
}

export async function mudarAtivoEntregador(entregadorId: string, ativo: boolean): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    await db
      .update(entregadores)
      .set({ ativo })
      .where(and(eq(entregadores.id, entregadorId), eq(entregadores.negocioId, negocioId)));
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao mudar entregador", e);
    return FALHA;
  }
}

/** As encomendas ficam sem entregador; avulsas e acertos dele vão junto. */
export async function excluirEntregador(entregadorId: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const r = await db
      .delete(entregadores)
      .where(and(eq(entregadores.id, entregadorId), eq(entregadores.negocioId, negocioId)))
      .returning({ id: entregadores.id });
    if (!r.length) return { ok: false, mensagem: "Entregador não encontrado." };
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao excluir entregador", e);
    return { ok: false, mensagem: "Não foi possível excluir. Tente novamente." };
  }
}

// ------------------------------------------------------------------ Bairros e taxa

const esquemaBairro = z.object({
  nome: z.string().trim().min(1, "Informe o bairro.").max(100, "Nome muito longo."),
  taxa: valor,
  pagamento: valor.nullable(),
});
export type DadosBairro = z.input<typeof esquemaBairro>;

export async function salvarBairro(dados: DadosBairro, bairroId?: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaBairro.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  try {
    if (bairroId) {
      const r = await db
        .update(bairrosEntrega)
        .set(v.data)
        .where(and(eq(bairrosEntrega.id, bairroId), eq(bairrosEntrega.negocioId, negocioId)))
        .returning({ id: bairrosEntrega.id });
      if (!r.length) return { ok: false, mensagem: "Bairro não encontrado." };
    } else {
      await db.insert(bairrosEntrega).values({ ...v.data, negocioId });
    }
    refresh();
    return { ok: true };
  } catch (e) {
    if (duplicado(e)) return { ok: false, mensagem: "Esse bairro já está cadastrado.", erros: { nome: "Já existe um bairro com esse nome." } };
    console.error("Erro ao salvar bairro", e);
    return FALHA;
  }
}

export async function excluirBairro(bairroId: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    await db.delete(bairrosEntrega).where(and(eq(bairrosEntrega.id, bairroId), eq(bairrosEntrega.negocioId, negocioId)));
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao excluir bairro", e);
    return { ok: false, mensagem: "Não foi possível excluir. Tente novamente." };
  }
}

const esquemaConfig = z.object({
  modo: z.enum(["manual", "fixa", "bairro", "distancia"]),
  taxaFixa: valor,
  origem: z
    .object({
      cep: z.string().transform((v) => v.replace(/\D/g, "")),
      rua: textoOpcional(150),
      numero: textoOpcional(20),
      bairro: textoOpcional(100),
      cidade: textoOpcional(100),
      uf: z.string().trim().toUpperCase().max(2),
      complemento: textoOpcional(100),
      lat: z.number().min(-90).max(90).nullable().optional(),
      lon: z.number().min(-180).max(180).nullable().optional(),
    })
    .nullable(),
  faixas: z
    .array(z.object({ ateKm: z.number().positive("Distância maior que zero.").max(500), taxa: valor }))
    .max(10, "Use até 10 faixas."),
});
export type DadosConfigEntregas = z.input<typeof esquemaConfig>;

export async function salvarConfigEntregas(dados: DadosConfigEntregas): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaConfig.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  const d = v.data;
  const kms = d.faixas.map((f) => f.ateKm);
  if (new Set(kms).size !== kms.length) return { ok: false, mensagem: "Há duas faixas com a mesma distância." };
  if (d.modo === "distancia" && !d.faixas.length) return { ok: false, mensagem: "Cadastre pelo menos uma faixa de distância." };
  try {
    await db
      .update(negocios)
      .set({ entregasConfig: { ...d, faixas: [...d.faixas].sort((a, b) => a.ateKm - b.ateKm) } })
      .where(eq(negocios.id, negocioId));
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao salvar configuração de entregas", e);
    return FALHA;
  }
}

// ------------------------------------------------------------------ Encomendas: entregador e comprovante

async function daEncomenda(negocioId: string, encomendaId: string) {
  if (!id.safeParse(encomendaId).success) return null;
  const [e] = await db
    .select({
      id: encomendas.id,
      acertoId: encomendas.acertoId,
      entregadorId: encomendas.entregadorId,
      entregueEm: encomendas.entregueEm,
      foto: encomendas.comprovanteFoto,
    })
    .from(encomendas)
    .where(and(eq(encomendas.id, encomendaId), eq(encomendas.negocioId, negocioId)));
  return e ?? null;
}

export async function definirEntregador(encomendaId: string, entregadorId: string | null): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const e = await daEncomenda(negocioId, encomendaId);
    if (!e) return SEM_ENCOMENDA;
    if (e.acertoId) return { ok: false, mensagem: "Esta entrega já foi paga num acerto. Desfaça o acerto para trocar o entregador." };
    let nome = "";
    if (entregadorId) {
      const [x] = await db
        .select({ nome: entregadores.nome })
        .from(entregadores)
        .where(and(eq(entregadores.id, entregadorId), eq(entregadores.negocioId, negocioId)));
      if (!x) return { ok: false, mensagem: "Entregador não encontrado." };
      nome = x.nome;
    }
    await db.batch([
      db.update(encomendas).set({ entregadorId, atualizadoEm: new Date() }).where(eq(encomendas.id, encomendaId)),
      db.insert(encomendaEventos).values({
        encomendaId,
        tipo: "entrega",
        descricao: entregadorId ? `Entregador: ${nome}` : "Entregador removido",
      }),
    ]);
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao definir entregador", e);
    return FALHA;
  }
}

const esquemaComprovante = z.object({
  /** "AAAA-MM-DDTHH:MM" em Brasília. */
  momento: z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, "Informe a data e a hora."),
  recebidoPor: textoOpcional(100),
  obs: textoOpcional(LIMITES.observacao),
});
export type DadosComprovante = z.input<typeof esquemaComprovante>;

/** Registra (ou corrige) a entrega com o comprovante. Entregar também marca a produção como pronta. */
export async function registrarEntrega(encomendaId: string, dados: DadosComprovante): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaComprovante.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  // Brasília não tem horário de verão desde 2019.
  const momento = new Date(`${v.data.momento}:00-03:00`);
  if (Number.isNaN(momento.getTime())) return { ok: false, mensagem: "Data inválida.", erros: { momento: "Data inválida." } };
  if (momento.getTime() > Date.now() + 5 * 60_000)
    return { ok: false, mensagem: "A entrega não pode ficar no futuro.", erros: { momento: "Não pode ser no futuro." } };
  try {
    const e = await daEncomenda(negocioId, encomendaId);
    if (!e) return SEM_ENCOMENDA;
    const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(momento);
    await db.batch([
      db
        .update(encomendas)
        .set({
          entregueEm: momento,
          producao: "pronto",
          recebidoPor: v.data.recebidoPor || null,
          comprovanteObs: v.data.obs || null,
          atualizadoEm: new Date(),
        })
        .where(eq(encomendas.id, encomendaId)),
      db.insert(encomendaEventos).values({
        encomendaId,
        tipo: "entrega",
        descricao: `${e.entregueEm ? "Comprovante atualizado" : "Entregue"} · ${hora}${v.data.recebidoPor ? ` · recebido por ${v.data.recebidoPor}` : ""}`,
      }),
    ]);
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao registrar entrega", e);
    return FALHA;
  }
}

export async function salvarFotoComprovante(encomendaId: string, dados: FormData): Promise<ResultadoSalvar & { url?: string }> {
  if (!r2Configurado()) return { ok: false, mensagem: "O envio de fotos ainda não foi configurado no sistema." };
  const negocioId = await obterNegocioAtualId();
  const e = await daEncomenda(negocioId, encomendaId);
  if (!e) return SEM_ENCOMENDA;
  const r = await receberFoto(dados, `negocios/${negocioId}/encomendas/${encomendaId}`);
  if (!r.ok) return r;
  try {
    await db
      .update(encomendas)
      .set({ comprovanteFoto: r.caminho })
      .where(and(eq(encomendas.id, encomendaId), eq(encomendas.negocioId, negocioId)));
  } catch (erro) {
    console.error("Erro ao salvar foto do comprovante", erro);
    await apagarObjeto(r.caminho);
    return FALHA;
  }
  await apagarObjeto(e.foto);
  refresh();
  return { ok: true, url: urlPublica(r.caminho) ?? undefined };
}

export async function removerFotoComprovante(encomendaId: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const e = await daEncomenda(negocioId, encomendaId);
    if (!e) return SEM_ENCOMENDA;
    await db
      .update(encomendas)
      .set({ comprovanteFoto: null })
      .where(and(eq(encomendas.id, encomendaId), eq(encomendas.negocioId, negocioId)));
    await apagarObjeto(e.foto);
    refresh();
    return { ok: true };
  } catch (erro) {
    console.error("Erro ao remover foto do comprovante", erro);
    return { ok: false, mensagem: "Não foi possível remover a foto. Tente novamente." };
  }
}

// ------------------------------------------------------------------ Entregas avulsas

const esquemaAvulsas = z
  .object({
    data: dataIso,
    canal: textoOpcional(60),
    entregadorId: z.string().min(1, "Escolha o entregador."),
    quantidade: z.int("Quantidade inteira.").min(1, "Pelo menos 1 entrega.").max(1000, "Quantidade muito alta."),
    valor,
    porBairro: z
      .array(z.object({ nome: z.string().trim().min(1).max(100), quantidade: z.int().min(1).max(1000), valor }))
      .max(50)
      .nullable(),
  })
  .refine((d) => !d.porBairro || d.porBairro.reduce((s, b) => s + b.quantidade, 0) === d.quantidade, {
    path: ["quantidade"],
    message: "A soma dos bairros não bate com a quantidade.",
  });
export type DadosAvulsas = z.input<typeof esquemaAvulsas>;

export async function lancarAvulsas(dados: DadosAvulsas): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaAvulsas.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  try {
    const [ent] = await db
      .select({ id: entregadores.id })
      .from(entregadores)
      .where(and(eq(entregadores.id, v.data.entregadorId), eq(entregadores.negocioId, negocioId)));
    if (!ent) return { ok: false, mensagem: "Entregador não encontrado.", erros: { entregadorId: "Escolha o entregador." } };
    await db.insert(entregasAvulsas).values({ ...v.data, canal: v.data.canal || null, negocioId });
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao lançar entregas avulsas", e);
    return FALHA;
  }
}

export async function excluirAvulsa(avulsaId: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const [a] = await db
      .select({ acertoId: entregasAvulsas.acertoId })
      .from(entregasAvulsas)
      .where(and(eq(entregasAvulsas.id, avulsaId), eq(entregasAvulsas.negocioId, negocioId)));
    if (!a) return { ok: false, mensagem: "Lançamento não encontrado." };
    if (a.acertoId) return { ok: false, mensagem: "Estas entregas já foram pagas num acerto. Desfaça o acerto antes." };
    await db.delete(entregasAvulsas).where(eq(entregasAvulsas.id, avulsaId));
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao excluir entregas avulsas", e);
    return { ok: false, mensagem: "Não foi possível excluir. Tente novamente." };
  }
}

// ------------------------------------------------------------------ Acerto

/**
 * Fecha o acerto do entregador no período: o servidor refaz a conta com o que está
 * no banco e marca as entregas pendentes como pagas.
 */
export async function fecharAcerto(entregadorId: string, inicio: string, fim: string): Promise<ResultadoSalvar & { valor?: number }> {
  const negocioId = await obterNegocioAtualId();
  if (!dataIso.safeParse(inicio).success || !dataIso.safeParse(fim).success || inicio > fim)
    return { ok: false, mensagem: "Período inválido." };
  try {
    const ctx = await carregarContextoEntrega(negocioId);
    const ent = ctx.entregadores.find((e) => e.id === entregadorId);
    if (!ent) return { ok: false, mensagem: "Entregador não encontrado." };
    const [encs, avulsas] = await Promise.all([
      db
        .select({
          id: encomendas.id,
          numero: encomendas.numero,
          clienteNome: encomendas.clienteNome,
          entregadorId: encomendas.entregadorId,
          bairroId: encomendas.bairroId,
          entregueEm: encomendas.entregueEm,
          canceladaEm: encomendas.canceladaEm,
          acertoId: encomendas.acertoId,
        })
        .from(encomendas)
        .where(and(eq(encomendas.negocioId, negocioId), eq(encomendas.entregadorId, entregadorId), isNotNull(encomendas.entregueEm), isNull(encomendas.canceladaEm))),
      db
        .select()
        .from(entregasAvulsas)
        .where(and(eq(entregasAvulsas.negocioId, negocioId), eq(entregasAvulsas.entregadorId, entregadorId))),
    ]);
    const lista = entregasParaAcerto(
      encs.map((e) => ({ ...e, entregueEm: e.entregueEm!.toISOString(), canceladaEm: null })),
      avulsas,
      ctx,
      inicio,
      fim,
    );
    const s = situacaoAcerto(ent, lista, []);
    if (!s.pendentes.length || s.saldo <= 0) return { ok: false, mensagem: "Não há nada a acertar neste período." };
    const acertoId = crypto.randomUUID();
    const idsEnc = s.pendentes.filter((x) => x.tipo === "encomenda").map((x) => x.id);
    const idsAv = s.pendentes.filter((x) => x.tipo === "avulsa").map((x) => x.id);
    await db.batch([
      db.insert(acertosEntregador).values({
        id: acertoId,
        negocioId,
        entregadorId,
        inicio,
        fim,
        entregas: s.pendentes.reduce((t, x) => t + x.quantidade, 0),
        diarias: s.diasPendentes.length,
        valor: s.saldo,
      }),
      ...(idsEnc.length
        ? [db.update(encomendas).set({ acertoId }).where(and(inArray(encomendas.id, idsEnc), eq(encomendas.negocioId, negocioId), isNull(encomendas.acertoId)))]
        : []),
      ...(idsAv.length
        ? [db.update(entregasAvulsas).set({ acertoId }).where(and(inArray(entregasAvulsas.id, idsAv), eq(entregasAvulsas.negocioId, negocioId), isNull(entregasAvulsas.acertoId)))]
        : []),
      ...idsEnc.map((encomendaId) =>
        db.insert(encomendaEventos).values({ encomendaId, tipo: "entrega", descricao: `Entrega paga ao entregador ${ent.nome} (acerto de ${formatarMoeda(s.saldo)})` }),
      ),
    ]);
    refresh();
    return { ok: true, valor: s.saldo };
  } catch (e) {
    console.error("Erro ao fechar acerto", e);
    return FALHA;
  }
}

/** Desfaz o acerto: as entregas voltam a ficar pendentes. */
export async function excluirAcerto(acertoId: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const r = await db
      .delete(acertosEntregador)
      .where(and(eq(acertosEntregador.id, acertoId), eq(acertosEntregador.negocioId, negocioId)))
      .returning({ id: acertosEntregador.id });
    if (!r.length) return { ok: false, mensagem: "Acerto não encontrado." };
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao desfazer acerto", e);
    return { ok: false, mensagem: "Não foi possível desfazer. Tente novamente." };
  }
}
