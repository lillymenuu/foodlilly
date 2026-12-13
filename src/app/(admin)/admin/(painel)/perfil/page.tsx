import { Suspense } from "react";
import { and, eq, gt } from "drizzle-orm";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { contasAcesso, sessoes, usuarios } from "@/db/schema";
import { obterSessao } from "@/lib/negocio-atual";
import { fotoDoUsuario, r2Configurado } from "@/lib/r2";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { TelaPerfilAdmin } from "./tela-perfil-admin";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo />
    </Suspense>
  );
}

function Carregando() {
  return (
    <>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-[36rem] rounded-2xl" />
    </>
  );
}

async function Conteudo() {
  await connection();
  const admin = await exigirSuperAdmin();
  const sessao = await obterSessao();

  const [[u], contas, ativas] = await Promise.all([
    db
      .select({
        nome: usuarios.name,
        email: usuarios.email,
        telefone: usuarios.telefone,
        cpf: usuarios.cpf,
        pais: usuarios.pais,
        criadoEm: usuarios.createdAt,
        imagem: usuarios.image,
      })
      .from(usuarios)
      .where(eq(usuarios.id, admin.id)),
    db
      .select({ provedor: contasAcesso.providerId })
      .from(contasAcesso)
      .where(eq(contasAcesso.userId, admin.id)),
    db
      .select({ id: sessoes.id })
      .from(sessoes)
      .where(and(eq(sessoes.userId, admin.id), gt(sessoes.expiresAt, new Date()))),
  ]);

  return (
    <TelaPerfilAdmin
      usuario={{
        nome: u.nome,
        email: u.email,
        telefone: u.telefone ?? "",
        cpf: u.cpf ?? "",
        pais: u.pais,
        criadoEm: u.criadoEm.toISOString(),
        foto: fotoDoUsuario(u.imagem),
      }}
      fotosAtivas={r2Configurado()}
      acesso={{
        temSenha: contas.some((c) => c.provedor === "credential"),
        temGoogle: contas.some((c) => c.provedor === "google"),
        sessoesAtivas: ativas.length,
        entrouEm: sessao?.session.createdAt.toISOString() ?? null,
      }}
    />
  );
}
