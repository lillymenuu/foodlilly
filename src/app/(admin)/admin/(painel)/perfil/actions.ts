"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";

import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { errosDoZod, esquemaDadosPessoais, somenteDigitos } from "@/lib/cadastro";
import { exigirSuperAdmin } from "@/lib/superadmin";

type Resultado =
  | { ok: true }
  | { ok: false; mensagem: string; erros?: Record<string, string> };

/** Dados pessoais do SuperAdmin (mesmas regras do cadastro). */
export async function salvarPerfilAdmin(dados: unknown): Promise<Resultado> {
  const admin = await exigirSuperAdmin();
  const r = esquemaDadosPessoais.safeParse(dados);
  if (!r.success)
    return {
      ok: false,
      mensagem: "Confira os campos destacados.",
      erros: errosDoZod(r.error),
    };
  await db
    .update(usuarios)
    .set({
      name: r.data.name,
      pais: r.data.pais,
      telefone: somenteDigitos(r.data.telefone),
      cpf: r.data.pais === "BR" ? somenteDigitos(r.data.cpf) : null,
      updatedAt: new Date(),
    })
    .where(eq(usuarios.id, admin.id));
  refresh();
  return { ok: true };
}
