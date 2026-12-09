import "server-only";

import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { negocios, pagamentos, usuarios } from "@/db/schema";
import { acessoDo } from "@/lib/negocio-atual";
import { ehSuperAdmin } from "@/lib/papeis";

import type { Cliente, PagamentoAdmin } from "./tipos";

/** Clientes (usuários com o negócio de cada um) e todos os pagamentos. */
export async function carregarClientes(): Promise<{
  clientes: Cliente[];
  pagamentos: PagamentoAdmin[];
}> {
  const [linhas, pags] = await Promise.all([
    db
      .select({
        usuarioId: usuarios.id,
        nome: usuarios.name,
        email: usuarios.email,
        telefone: usuarios.telefone,
        pais: usuarios.pais,
        cadastroEm: usuarios.createdAt,
        negocioId: negocios.id,
        negocioNome: negocios.nome,
        plano: negocios.plano,
        testeAte: negocios.testeAte,
        pagoAte: negocios.pagoAte,
        isento: negocios.isento,
        bloqueado: negocios.bloqueado,
      })
      .from(usuarios)
      .leftJoin(negocios, eq(negocios.usuarioId, usuarios.id))
      .orderBy(desc(usuarios.createdAt)),
    db
      .select({
        id: pagamentos.id,
        negocioId: pagamentos.negocioId,
        plano: pagamentos.plano,
        valor: pagamentos.valor,
        meses: pagamentos.meses,
        pagoEm: pagamentos.pagoEm,
        acessoAte: pagamentos.acessoAte,
        origem: pagamentos.origem,
        observacao: pagamentos.observacao,
        criadoEm: pagamentos.criadoEm,
      })
      .from(pagamentos)
      .orderBy(desc(pagamentos.pagoEm), desc(pagamentos.criadoEm)),
  ]);

  const agora = new Date();
  const porNegocio = new Map<string, PagamentoAdmin[]>();

  // A conta de SuperAdmin não é cliente: fica fora da lista e dos indicadores.
  const clientes: Cliente[] = linhas
    .filter((l) => !ehSuperAdmin(l.email))
    .map((l) => {
      const a = l.negocioId
        ? acessoDo(
            {
              isento: l.isento ?? false,
              bloqueado: l.bloqueado ?? false,
              pagoAte: l.pagoAte,
              testeAte: l.testeAte,
            },
            agora,
          )
        : { situacao: "expirado" as const, ate: null, dias: 0 };
      return {
        usuarioId: l.usuarioId,
        nome: l.nome,
        email: l.email,
        telefone: l.telefone,
        pais: l.pais,
        cadastroEm: l.cadastroEm.toISOString(),
        negocioId: l.negocioId,
        negocioNome: l.negocioNome,
        plano: l.plano ?? "basico",
        testeAte: l.testeAte?.toISOString() ?? null,
        pagoAte: l.pagoAte?.toISOString() ?? null,
        isento: l.isento ?? false,
        bloqueado: l.bloqueado ?? false,
        situacao: a.situacao,
        ate: a.ate?.toISOString() ?? null,
        dias: a.dias,
        totalPago: 0,
        pagamentos: 0,
      };
    });

  const nomes = new Map(
    clientes.filter((c) => c.negocioId).map((c) => [c.negocioId!, c]),
  );
  const lista: PagamentoAdmin[] = pags.map((p) => {
    const c = nomes.get(p.negocioId);
    const item: PagamentoAdmin = {
      id: p.id,
      negocioId: p.negocioId,
      cliente: c?.nome ?? "Negócio sem usuário",
      email: c?.email ?? null,
      plano: p.plano,
      valor: p.valor,
      meses: p.meses,
      pagoEm: p.pagoEm,
      acessoAte: p.acessoAte.toISOString(),
      origem: p.origem,
      observacao: p.observacao,
    };
    porNegocio.set(p.negocioId, [...(porNegocio.get(p.negocioId) ?? []), item]);
    return item;
  });

  for (const c of clientes) {
    const ps = c.negocioId ? (porNegocio.get(c.negocioId) ?? []) : [];
    c.pagamentos = ps.length;
    c.totalPago = ps.reduce((s, p) => s + p.valor, 0);
  }

  return { clientes, pagamentos: lista };
}
