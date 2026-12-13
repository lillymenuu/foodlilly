"use server";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { fornecedores, lancamentos } from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";
import { infoChave } from "@/lib/nfce";

export type Consulta =
  | {
      ok: true;
      /** Nome da loja: do fornecedor já cadastrado com o CNPJ ou da consulta pública do CNPJ. */
      loja: string | null;
      fornecedorCadastrado: boolean;
      /** O cupom já foi lançado. */
      repetido: { data: string; valor: number } | null;
    }
  | { ok: false; mensagem: string };

/** Primeira letra maiúscula em nomes que vêm todos em caixa alta ("PADARIA DO JOAO LTDA"). */
function nomeLegivel(nome: string) {
  const t = nome.trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase()) return t;
  const minusculas = new Set(["de", "da", "do", "das", "dos", "e"]);
  return t
    .toLowerCase()
    .split(" ")
    .map((p, i) =>
      i > 0 && minusculas.has(p)
        ? p
        : /^(s\/?a\.?|me|epp|eireli)$/i.test(p)
          ? p.toUpperCase()
          : p.charAt(0).toUpperCase() + p.slice(1),
    )
    .join(" ");
}

/** Nome da empresa pelo CNPJ (BrasilAPI, dados públicos da Receita). Falha = sem nome. */
async function nomePeloCnpj(cnpj: string) {
  if (!/^\d{14}$/.test(cnpj)) return null;
  try {
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      signal: AbortSignal.timeout(5000),
      // Sem User-Agent a BrasilAPI responde 403 para o fetch do Node.
      headers: { accept: "application/json", "user-agent": "foodlilly/1.0" },
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { nome_fantasia?: string | null; razao_social?: string | null };
    const nome = j.nome_fantasia?.trim() || j.razao_social?.trim();
    return nome ? nomeLegivel(nome).slice(0, 100) : null;
  } catch {
    return null;
  }
}

/** Confere se o cupom já foi lançado e descobre o nome da loja. */
export async function consultarCupom(chave: string): Promise<Consulta> {
  const negocioId = await obterNegocioAtualId();
  const info = infoChave(chave);
  if (!info) return { ok: false, mensagem: "Chave de acesso inválida." };
  try {
    const [[repetido], [fornecedor]] = await Promise.all([
      db
        .select({ data: lancamentos.data, valor: lancamentos.valor })
        .from(lancamentos)
        .where(and(eq(lancamentos.negocioId, negocioId), eq(lancamentos.nfceChave, chave)))
        .limit(1),
      db
        .select({ nome: fornecedores.nome })
        .from(fornecedores)
        .where(and(eq(fornecedores.negocioId, negocioId), eq(fornecedores.documento, info.cnpj)))
        .limit(1),
    ]);
    return {
      ok: true,
      loja: fornecedor?.nome ?? (await nomePeloCnpj(info.cnpj)),
      fornecedorCadastrado: !!fornecedor,
      repetido: repetido ?? null,
    };
  } catch (e) {
    console.error("Erro ao consultar cupom", e);
    return { ok: false, mensagem: "Não foi possível consultar agora. Tente novamente." };
  }
}
