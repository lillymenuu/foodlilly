"use server";

import { and, desc, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import {
  configuracoes,
  negocios,
  pagamentos,
  PLANOS as PLANOS_DB,
} from "@/db/schema";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { vencimentoApos } from "./tipos";

type Resultado = { ok: true; mensagem: string } | { ok: false; mensagem: string };

const id = z.uuid("Cliente inválido.");

async function negocioPorId(negocioId: string) {
  const [n] = await db
    .select()
    .from(negocios)
    .where(eq(negocios.id, negocioId))
    .limit(1);
  return n;
}

// ------------------------------------------------------------------ Pagamento

const esquemaPagamento = z.object({
  negocioId: id,
  plano: z.enum(PLANOS_DB),
  valor: z
    .number("Informe o valor.")
    .positive("Informe o valor.")
    .max(100_000, "Valor muito alto."),
  meses: z.int().min(1, "Mínimo 1 mês.").max(24, "Máximo 24 meses."),
  pagoEm: z.iso.date("Informe a data do pagamento."),
  observacao: z.string().trim().max(500).optional(),
});

/**
 * Registra um pagamento recebido por Pix e libera o acesso: soma os meses a
 * partir do vencimento atual (se ainda estiver em dia) ou de hoje.
 */
export async function registrarPagamento(dados: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const r = esquemaPagamento.safeParse(dados);
  if (!r.success)
    return { ok: false, mensagem: r.error.issues[0]?.message ?? "Dados inválidos." };
  const n = await negocioPorId(r.data.negocioId);
  if (!n) return { ok: false, mensagem: "Cliente não encontrado." };

  const agora = new Date();
  const base = n.pagoAte && n.pagoAte > agora ? n.pagoAte : agora;
  const acessoAte = vencimentoApos(base, r.data.meses);

  await db.batch([
    db.insert(pagamentos).values({
      negocioId: n.id,
      plano: r.data.plano,
      valor: r.data.valor,
      meses: r.data.meses,
      pagoEm: r.data.pagoEm,
      acessoAte,
      observacao: r.data.observacao || null,
    }),
    db
      .update(negocios)
      .set({ pagoAte: acessoAte, plano: r.data.plano })
      .where(eq(negocios.id, n.id)),
  ]);
  refresh();
  return {
    ok: true,
    mensagem: `Acesso liberado até ${acessoAte.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`,
  };
}

/**
 * Exclui um pagamento registrado por engano. O vencimento volta a ser o do
 * pagamento mais recente que sobrar (ou nenhum).
 */
export async function excluirPagamento(pagamentoId: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const pid = id.safeParse(pagamentoId);
  if (!pid.success) return { ok: false, mensagem: "Pagamento inválido." };
  const [p] = await db
    .select()
    .from(pagamentos)
    .where(eq(pagamentos.id, pid.data))
    .limit(1);
  if (!p) return { ok: false, mensagem: "Pagamento não encontrado." };

  // O vencimento passa a ser o do maior entre os outros pagamentos do cliente.
  const [restante] = await db
    .select({ acessoAte: pagamentos.acessoAte, plano: pagamentos.plano })
    .from(pagamentos)
    .where(and(eq(pagamentos.negocioId, p.negocioId), ne(pagamentos.id, p.id)))
    .orderBy(desc(pagamentos.acessoAte))
    .limit(1);

  await db.batch([
    db.delete(pagamentos).where(eq(pagamentos.id, p.id)),
    db
      .update(negocios)
      .set({
        pagoAte: restante?.acessoAte ?? null,
        ...(restante ? { plano: restante.plano } : {}),
      })
      .where(eq(negocios.id, p.negocioId)),
  ]);
  refresh();
  return { ok: true, mensagem: "Pagamento excluído e vencimento ajustado." };
}

// ------------------------------------------------------------------ Teste, isenção e bloqueio

const esquemaTeste = z.object({
  negocioId: id,
  dias: z.int().min(1, "Mínimo 1 dia.").max(90, "Máximo 90 dias."),
});

/** Estende o teste grátis a partir do fim atual (ou de hoje, se já acabou). */
export async function estenderTeste(dados: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const r = esquemaTeste.safeParse(dados);
  if (!r.success)
    return { ok: false, mensagem: r.error.issues[0]?.message ?? "Dados inválidos." };
  const n = await negocioPorId(r.data.negocioId);
  if (!n) return { ok: false, mensagem: "Cliente não encontrado." };

  const agora = new Date();
  const base = n.testeAte && n.testeAte > agora ? n.testeAte : agora;
  const testeAte = new Date(base.getTime() + r.data.dias * 86_400_000);
  await db.update(negocios).set({ testeAte }).where(eq(negocios.id, n.id));
  refresh();
  return {
    ok: true,
    mensagem: `Teste estendido até ${testeAte.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`,
  };
}

const esquemaMarca = z.object({ negocioId: id, valor: z.boolean() });

export async function definirIsento(dados: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const r = esquemaMarca.safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Dados inválidos." };
  await db
    .update(negocios)
    .set({ isento: r.data.valor })
    .where(eq(negocios.id, r.data.negocioId));
  refresh();
  return {
    ok: true,
    mensagem: r.data.valor
      ? "Cliente isento: acesso liberado sem cobrança."
      : "Isenção removida.",
  };
}

export async function definirBloqueio(dados: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const r = esquemaMarca.safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Dados inválidos." };
  await db
    .update(negocios)
    .set({ bloqueado: r.data.valor })
    .where(eq(negocios.id, r.data.negocioId));
  refresh();
  return {
    ok: true,
    mensagem: r.data.valor ? "Acesso bloqueado." : "Acesso liberado novamente.",
  };
}

// ------------------------------------------------------------------ Configurações

const esquemaConfig = z.object({
  pixTipo: z.enum(["cpf", "cnpj", "email", "telefone", "aleatoria"]).nullable(),
  pixChave: z.string().trim().max(120, "Chave muito longa."),
  pixRecebedor: z.string().trim().max(120, "Nome muito longo."),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v === "" || (v.length >= 10 && v.length <= 15), {
      message: "WhatsApp com DDI e DDD, ex.: 55 11 91234-5678.",
    }),
});

export async function salvarConfiguracoes(dados: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const r = esquemaConfig.safeParse(dados);
  if (!r.success)
    return { ok: false, mensagem: r.error.issues[0]?.message ?? "Dados inválidos." };
  const valores = {
    pixTipo: r.data.pixChave ? r.data.pixTipo : null,
    pixChave: r.data.pixChave || null,
    pixRecebedor: r.data.pixRecebedor || null,
    whatsapp: r.data.whatsapp || null,
    atualizadoEm: new Date(),
  };
  await db
    .insert(configuracoes)
    .values({ id: "sistema", ...valores })
    .onConflictDoUpdate({ target: configuracoes.id, set: valores });
  refresh();
  return { ok: true, mensagem: "Configurações salvas." };
}
