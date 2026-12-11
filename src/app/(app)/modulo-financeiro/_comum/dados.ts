import "server-only";

import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@/db";
import {
  categoriasFinanceiras,
  contasBancarias,
  fornecedores,
  lancamentos,
} from "@/db/schema";

import { periodoAnterior } from "../dre/calculo";
import { hojeBr } from "../gastos-recebimentos/tipos";
import type { LancamentoAnalise, Regime } from "./tipos";

const dataValida = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;

/** Filtros do endereço; padrão: mês atual, todas as contas, só pagos. */
export function lerFiltros(sp: Record<string, string | string[] | undefined>) {
  const hoje = hojeBr();
  const fimDoMes = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7), 0))
    .toISOString()
    .slice(0, 10);
  let inicio = dataValida(sp.inicio) ?? `${hoje.slice(0, 7)}-01`;
  let fim = dataValida(sp.fim) ?? fimDoMes;
  if (inicio > fim) [inicio, fim] = [fim, inicio];
  const regime: Regime = sp.regime === "competencia" ? "competencia" : "caixa";
  return {
    hoje,
    periodo: { inicio, fim },
    anterior: periodoAnterior(inicio, fim),
    regime,
    contaPedida: typeof sp.conta === "string" ? sp.conta : null,
  };
}

export async function listarContasAnalise(negocioId: string) {
  return db
    .select({
      id: contasBancarias.id,
      nome: contasBancarias.nome,
      padrao: contasBancarias.padrao,
      saldoInicial: contasBancarias.saldoInicial,
      dataSaldoInicial: contasBancarias.dataSaldoInicial,
    })
    .from(contasBancarias)
    .where(eq(contasBancarias.negocioId, negocioId))
    .orderBy(desc(contasBancarias.padrao), asc(contasBancarias.criadoEm));
}

/** Lançamentos de `inicio` a `fim` (sem filtro de pago: o regime é aplicado na tela). */
export async function carregarLancamentosAnalise(
  negocioId: string,
  inicio: string,
  fim: string,
  conta: string | null,
): Promise<LancamentoAnalise[]> {
  const principal = alias(categoriasFinanceiras, "principal");
  const linhas = await db
    .select({
      id: lancamentos.id,
      contaId: lancamentos.contaId,
      data: lancamentos.data,
      grupo: lancamentos.grupo,
      chave: principal.chave,
      chavePropria: categoriasFinanceiras.chave,
      principal: principal.nome,
      subcategoria: categoriasFinanceiras.nome,
      descricao: lancamentos.descricao,
      fornecedor: fornecedores.nome,
      pessoaNome: lancamentos.pessoaNome,
      formaPagamento: lancamentos.formaPagamento,
      valor: lancamentos.valor,
      pago: lancamentos.pago,
    })
    .from(lancamentos)
    .innerJoin(categoriasFinanceiras, eq(categoriasFinanceiras.id, lancamentos.categoriaId))
    .leftJoin(principal, eq(principal.id, categoriasFinanceiras.paiId))
    .leftJoin(fornecedores, eq(fornecedores.id, lancamentos.fornecedorId))
    .where(
      and(
        eq(lancamentos.negocioId, negocioId),
        gte(lancamentos.data, inicio),
        lte(lancamentos.data, fim),
        ...(conta ? [eq(lancamentos.contaId, conta)] : []),
      ),
    )
    .orderBy(asc(lancamentos.data), asc(lancamentos.criadoEm));

  return linhas.map((l) => ({
    id: l.id,
    contaId: l.contaId,
    data: l.data,
    grupo: l.grupo,
    chave: l.chave ?? l.chavePropria,
    // Lançamento sempre aponta para uma subcategoria; sem principal, ela mesma é a linha.
    principal: l.principal ?? l.subcategoria,
    subcategoria: l.subcategoria,
    descricao: l.descricao,
    pessoa: l.fornecedor ?? l.pessoaNome,
    formaPagamento: l.formaPagamento,
    valor: l.valor,
    pago: l.pago,
  }));
}
