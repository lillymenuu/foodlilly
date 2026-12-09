import "server-only";

import { notFound, redirect } from "next/navigation";

import { obterSessao } from "./negocio-atual";

/**
 * SuperAdmin (dono do sistema): e-mails listados em `SUPERADMIN_EMAILS`
 * (separados por vírgula), no `.env.local` e na Vercel. Fica fora do código
 * porque o repositório é público.
 */
const emails = () =>
  (process.env.SUPERADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const ehSuperAdmin = (email: string | null | undefined) =>
  Boolean(email) && emails().includes(email!.toLowerCase());

/**
 * Exige o SuperAdmin logado (páginas e ações de /admin). Sem sessão, vai para
 * o login; logado sem permissão, a página "não existe".
 */
export async function exigirSuperAdmin() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar?voltar=/admin");
  if (!ehSuperAdmin(sessao.user.email)) notFound();
  return sessao.user;
}
