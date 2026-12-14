import "server-only";

import { and, desc, eq, gte } from "drizzle-orm";

import { db } from "@/db";
import { acertosEntregador, entregasAvulsas, negocios } from "@/db/schema";
import { r2Configurado } from "@/lib/r2";

import { carregarContextoEntrega, carregarEncomendas, listarClientes } from "../_comum/dados";
import type { Acerto, Avulsa } from "../_comum/entregas";
import { hojeBr, somarDias } from "../_comum/tipos";

/** Tudo o que a tela de Entregas precisa. */
export async function carregarEntregas(negocioId: string) {
  const desde = somarDias(hojeBr(), -400);
  const [encomendas, clientes, entrega, avulsas, acertos, [neg]] = await Promise.all([
    carregarEncomendas(negocioId),
    listarClientes(negocioId),
    carregarContextoEntrega(negocioId),
    db
      .select()
      .from(entregasAvulsas)
      .where(and(eq(entregasAvulsas.negocioId, negocioId), gte(entregasAvulsas.data, desde)))
      .orderBy(desc(entregasAvulsas.data), desc(entregasAvulsas.criadoEm)),
    db
      .select()
      .from(acertosEntregador)
      .where(eq(acertosEntregador.negocioId, negocioId))
      .orderBy(desc(acertosEntregador.criadoEm))
      .limit(500),
    db.select({ nome: negocios.nome }).from(negocios).where(eq(negocios.id, negocioId)),
  ]);
  return {
    // Só o que é entrega (as retiradas ficam nos Pedidos).
    encomendas: encomendas.filter((e) => e.tipoEntrega === "entrega"),
    // Bairros dos clientes, para sugerir no cadastro de bairros.
    bairrosClientes: [...new Set(clientes.map((c) => c.enderecoPartes?.bairro?.trim()).filter((b): b is string => !!b))],
    entrega,
    avulsas: avulsas.map(
      (a): Avulsa => ({
        id: a.id,
        data: a.data,
        canal: a.canal,
        entregadorId: a.entregadorId,
        quantidade: a.quantidade,
        valor: a.valor,
        porBairro: a.porBairro,
        acertoId: a.acertoId,
      }),
    ),
    acertos: acertos.map(
      (a): Acerto => ({
        id: a.id,
        entregadorId: a.entregadorId,
        inicio: a.inicio,
        fim: a.fim,
        entregas: a.entregas,
        diarias: a.diarias,
        valor: a.valor,
        criadoEm: a.criadoEm.toISOString(),
      }),
    ),
    negocio: neg?.nome ?? "",
    fotos: r2Configurado(),
    hoje: hojeBr(),
  };
}

export type DadosEntregas = Awaited<ReturnType<typeof carregarEntregas>>;
