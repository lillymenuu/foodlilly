"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";

import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { errosDoZod, esquemaDadosPessoais, somenteDigitos } from "@/lib/cadastro";
import {
  apagarFotoDoUsuario,
  apagarObjeto,
  fotoDoUsuario,
  receberFoto,
} from "@/lib/r2";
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

/** Foto do SuperAdmin (aparece no menu do topo do painel). Grava na hora. */
export async function salvarFotoAdmin(
  dados: FormData,
): Promise<{ ok: true; url?: string } | { ok: false; mensagem: string }> {
  const admin = await exigirSuperAdmin();
  const r = await receberFoto(dados, `usuarios/${admin.id}`);
  if (!r.ok) return r;
  try {
    await db
      .update(usuarios)
      .set({ image: r.caminho, updatedAt: new Date() })
      .where(eq(usuarios.id, admin.id));
  } catch (erro) {
    console.error("Erro ao salvar foto do SuperAdmin", erro);
    await apagarObjeto(r.caminho);
    return { ok: false, mensagem: "Não foi possível salvar. Tente novamente." };
  }
  await apagarFotoDoUsuario(admin.image);
  refresh();
  return { ok: true, url: fotoDoUsuario(r.caminho) ?? undefined };
}

export async function removerFotoAdmin(): Promise<Resultado> {
  const admin = await exigirSuperAdmin();
  try {
    await db
      .update(usuarios)
      .set({ image: null, updatedAt: new Date() })
      .where(eq(usuarios.id, admin.id));
  } catch (erro) {
    console.error("Erro ao remover foto do SuperAdmin", erro);
    return { ok: false, mensagem: "Não foi possível remover. Tente novamente." };
  }
  await apagarFotoDoUsuario(admin.image);
  refresh();
  return { ok: true };
}
