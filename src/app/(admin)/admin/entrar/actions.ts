"use server";

import { obterSessao } from "@/lib/negocio-atual";
import { ehSuperAdmin } from "@/lib/papeis";

/** Depois do login no painel: confirma que a conta é de SuperAdmin. */
export async function confirmarAcessoPainel(): Promise<boolean> {
  const sessao = await obterSessao();
  return Boolean(sessao && ehSuperAdmin(sessao.user.email));
}
