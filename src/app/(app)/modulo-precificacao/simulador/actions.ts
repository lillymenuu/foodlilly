"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { fichas, simulacoes } from "@/db/schema";
import { garantirNegocioQuery, obterNegocioAtualId } from "@/lib/negocio-atual";

type Resultado = { ok: true; id: string } | { ok: false; mensagem: string };

const quantidade = z.int("Quantidade inválida.").min(1).max(999);
const taxa = z.number().min(0).max(0.99).nullable();

const esquema = z.object({
  id: z.uuid().nullable(),
  nome: z
    .string()
    .trim()
    .min(1, "Dê um nome para a simulação.")
    .max(80, "Nome muito longo."),
  itens: z
    .array(
      z.discriminatedUnion("tipo", [
        z.object({ tipo: z.literal("produto"), fichaId: z.uuid(), quantidade }),
        z.object({
          tipo: z.literal("industrializado"),
          nome: z.string().trim().min(1, "Item sem nome.").max(80),
          custo: z.number().min(0).max(1_000_000),
          quantidade,
        }),
      ]),
    )
    .min(1, "Adicione ao menos um item ao combo.")
    .max(50, "Use no máximo 50 itens."),
  preco: z
    .number({ error: "Informe o preço de venda." })
    .positive("Informe o preço de venda.")
    .max(10_000_000),
  imposto: taxa,
  taxaCredito: taxa,
});

/** Cria ou atualiza uma simulação do negócio atual. */
export async function salvarSimulacao(dados: unknown): Promise<Resultado> {
  const r = esquema.safeParse(dados);
  if (!r.success)
    return { ok: false, mensagem: r.error.issues[0]?.message ?? "Dados inválidos." };
  const negocioId = await obterNegocioAtualId();
  const d = r.data;

  // Só produtos do próprio negócio entram no combo.
  const ids = [
    ...new Set(d.itens.flatMap((i) => (i.tipo === "produto" ? [i.fichaId] : []))),
  ];
  if (ids.length) {
    const achados = await db
      .select({ id: fichas.id })
      .from(fichas)
      .where(
        and(
          eq(fichas.negocioId, negocioId),
          eq(fichas.tipo, "produto"),
          inArray(fichas.id, ids),
        ),
      );
    if (achados.length !== ids.length)
      return { ok: false, mensagem: "Algum produto do combo não existe mais." };
  }

  const valores = {
    nome: d.nome,
    itens: d.itens,
    preco: Math.round(d.preco * 100) / 100,
    imposto: d.imposto,
    taxaCredito: d.taxaCredito,
  };

  if (d.id) {
    const [atual] = await db
      .update(simulacoes)
      .set({ ...valores, atualizadoEm: new Date() })
      .where(and(eq(simulacoes.id, d.id), eq(simulacoes.negocioId, negocioId)))
      .returning({ id: simulacoes.id });
    if (!atual) return { ok: false, mensagem: "Simulação não encontrada." };
    refresh();
    return { ok: true, id: atual.id };
  }

  const id = crypto.randomUUID();
  await db.batch([
    garantirNegocioQuery(negocioId),
    db.insert(simulacoes).values({ id, negocioId, ...valores }),
  ]);
  refresh();
  return { ok: true, id };
}

export async function excluirSimulacao(
  id: unknown,
): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  const r = z.uuid().safeParse(id);
  if (!r.success) return { ok: false, mensagem: "Simulação inválida." };
  const negocioId = await obterNegocioAtualId();
  await db
    .delete(simulacoes)
    .where(and(eq(simulacoes.id, r.data), eq(simulacoes.negocioId, negocioId)));
  refresh();
  return { ok: true };
}
