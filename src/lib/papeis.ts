import "server-only";

/**
 * SuperAdmin (dono do sistema): e-mails listados em `SUPERADMIN_EMAILS`
 * (separados por vírgula), no `.env.local` e na Vercel. Fica fora do código
 * porque o repositório é público. Essas contas usam só o painel (/admin),
 * nunca a área do cliente.
 */
const emails = () =>
  (process.env.SUPERADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const ehSuperAdmin = (email: string | null | undefined) =>
  Boolean(email) && emails().includes(email!.toLowerCase());
