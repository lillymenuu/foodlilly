"use server";

import { obterSessao } from "@/lib/negocio-atual";
import { ehSuperAdmin } from "@/lib/papeis";

/** Depois do login do cliente: a conta de SuperAdmin não entra pela área do cliente. */
export async function contaEhDoPainel(): Promise<boolean> {
  const sessao = await obterSessao();
  return Boolean(sessao && ehSuperAdmin(sessao.user.email));
}
