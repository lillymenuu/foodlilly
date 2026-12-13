"use server";

import { refresh, updateTag } from "next/cache";

import { esquemaLanding } from "@/config/landing";
import { db } from "@/db";
import { configuracoes } from "@/db/schema";
import { TAG_LANDING } from "@/lib/landing";
import { exigirSuperAdmin } from "@/lib/superadmin";

type Resultado = { ok: true } | { ok: false; mensagem: string; secao?: string };

async function gravar(landing: unknown) {
  const valores = { landing, atualizadoEm: new Date() };
  await db
    .insert(configuracoes)
    .values({ id: "sistema", ...valores })
    .onConflictDoUpdate({ target: configuracoes.id, set: valores });
  // A página inicial é estática (em cache): sai com os textos novos já na próxima visita.
  updateTag(TAG_LANDING);
  refresh();
}

/** Textos da página inicial. */
export async function salvarLanding(dados: unknown): Promise<Resultado> {
  await exigirSuperAdmin();
  const r = esquemaLanding.safeParse(dados);
  if (!r.success) {
    const erro = r.error.issues[0];
    return {
      ok: false,
      mensagem: erro?.message ?? "Confira os textos.",
      secao: typeof erro?.path[0] === "string" ? erro.path[0] : undefined,
    };
  }
  try {
    await gravar(r.data);
  } catch (erro) {
    console.error("Erro ao salvar a página inicial", erro);
    return { ok: false, mensagem: "Não foi possível salvar. Tente novamente." };
  }
  return { ok: true };
}

/** Volta todos os textos ao padrão do sistema. */
export async function restaurarLanding(): Promise<Resultado> {
  await exigirSuperAdmin();
  try {
    await gravar(null);
  } catch (erro) {
    console.error("Erro ao restaurar a página inicial", erro);
    return { ok: false, mensagem: "Não foi possível restaurar. Tente novamente." };
  }
  return { ok: true };
}
