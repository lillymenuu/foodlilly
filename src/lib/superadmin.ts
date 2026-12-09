import "server-only";

import { notFound, redirect } from "next/navigation";

import { obterSessao } from "./negocio-atual";
import { ehSuperAdmin } from "./papeis";

export { ehSuperAdmin };

/**
 * Exige o SuperAdmin logado (páginas e ações de /admin). Sem sessão, vai para
 * o login do painel; logado com uma conta de cliente, a página "não existe".
 */
export async function exigirSuperAdmin() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/admin/entrar");
  if (!ehSuperAdmin(sessao.user.email)) notFound();
  return sessao.user;
}
