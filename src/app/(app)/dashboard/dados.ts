import "server-only";

import { and, desc, eq, gte, lte, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  categoriasFinanceiras,
  contasBancarias,
  fornecedores,
  lancamentos,
  negocios,
} from "@/db/schema";

import { carregarCadastros } from "../modulo-estoque/_comum/dados";
import { DIAS_VENCENDO } from "../modulo-estoque/controle-estoque/tipos";
import {
  diasAte,
  situacaoDe,
  situacaoFicha,
  type CadastroEstoque,
  type Situacao,
} from "../modulo-estoque/_comum/tipos";
import { saldosDasContas } from "../modulo-financeiro/saldos";
import { hojeBr } from "../modulo-financeiro/gastos-recebimentos/tipos";
import type { GrupoFinanceiro } from "../modulo-financeiro/contas/catalogo-categorias";
import { carregarTudo } from "../modulo-precificacao/receitas/dados";

export type ProdutoMargem = { id: string; nome: string; margem: number };

export type MesFinanceiro = { mes: string; receitas: number; despesas: number };

export type LancamentoRecente = {
  id: string;
  grupo: GrupoFinanceiro;
  categoria: string;
  descricao: string | null;
  pessoa: string | null;
  data: string;
  valor: number;
  pago: boolean;
};

export type DadosDashboard = {
  hoje: string;
  margemMeta: number;
  /** Produtos com preço calculado, com a margem da ficha (%). */
  produtos: ProdutoMargem[];
  produtosSemPreco: number;
  /** Quantas contas bancárias e o saldo atual somado. */
  contas: number;
  saldo: number;
  /** Últimos 12 meses (o atual por último), só com os lançamentos do Financeiro. */
  meses: MesFinanceiro[];
  recentes: LancamentoRecente[];
  estoque: {
    situacoes: Record<Situacao, number>;
    valor: number;
    lotesVencendo: number;
    lotesVencidos: number;
  };
};

/** "2026-12" de `hoje` menos `n` meses. */
function mesAntes(hoje: string, n: number) {
  const d = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1 - n, 1));
  return d.toISOString().slice(0, 7);
}

export async function carregarDashboard(negocioId: string): Promise<DadosDashboard> {
  const hoje = hojeBr();
  const primeiroMes = mesAntes(hoje, 11);
  const ultimoDia = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7), 0))
    .toISOString()
    .slice(0, 10);

  const [tudo, [negocio], porMes, saldos, recentes, deInsumos, deFichas] =
    await Promise.all([
      carregarTudo(negocioId),
      db
        .select({ margemMeta: negocios.margemMeta })
        .from(negocios)
        .where(eq(negocios.id, negocioId))
        .limit(1),
      db
        .select({
          mes: sql<string>`to_char(${lancamentos.data}, 'YYYY-MM')`,
          receitas: sql<string>`coalesce(sum(case when ${lancamentos.grupo} = 'recebimentos' then ${lancamentos.valor} else 0 end), 0)`,
          despesas: sql<string>`coalesce(sum(case when ${lancamentos.grupo} <> 'recebimentos' then ${lancamentos.valor} else 0 end), 0)`,
        })
        .from(lancamentos)
        .where(
          and(
            eq(lancamentos.negocioId, negocioId),
            gte(lancamentos.data, `${primeiroMes}-01`),
            lte(lancamentos.data, ultimoDia),
          ),
        )
        .groupBy(sql`1`),
      saldosDasContas(negocioId),
      db
        .select({
          id: lancamentos.id,
          grupo: lancamentos.grupo,
          categoria: categoriasFinanceiras.nome,
          descricao: lancamentos.descricao,
          fornecedor: fornecedores.nome,
          pessoaNome: lancamentos.pessoaNome,
          data: lancamentos.data,
          valor: lancamentos.valor,
          pago: lancamentos.pago,
        })
        .from(lancamentos)
        .innerJoin(contasBancarias, eq(contasBancarias.id, lancamentos.contaId))
        .innerJoin(
          categoriasFinanceiras,
          eq(categoriasFinanceiras.id, lancamentos.categoriaId),
        )
        .leftJoin(fornecedores, eq(fornecedores.id, lancamentos.fornecedorId))
        // Até hoje: parcelas futuras não tomam o lugar do que já aconteceu.
        .where(and(eq(lancamentos.negocioId, negocioId), lte(lancamentos.data, hoje)))
        .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm))
        .limit(6),
      carregarCadastros(negocioId, "insumo"),
      carregarCadastros(negocioId, "ficha"),
    ]);

  // Produtos com preço válido (o mesmo critério dos Relatórios).
  const produtos: ProdutoMargem[] = [];
  let produtosSemPreco = 0;
  for (const f of tudo.fichas) {
    if (f.tipo !== "produto") continue;
    const p = tudo.resultados.get(f.id)?.preco;
    if (!p?.valido || p.preco <= 0) produtosSemPreco++;
    else produtos.push({ id: f.id, nome: f.nome, margem: f.margem ?? 0 });
  }

  const totais = new Map(porMes.map((m) => [m.mes, m]));
  const meses: MesFinanceiro[] = Array.from({ length: 12 }, (_, i) => {
    const mes = mesAntes(hoje, 11 - i);
    const t = totais.get(mes);
    return {
      mes,
      receitas: Number(t?.receitas ?? 0),
      despesas: Number(t?.despesas ?? 0),
    };
  });

  const situacoes: Record<Situacao, number> = {
    critico: 0,
    atencao: 0,
    adequado: 0,
    sem_estoque: 0,
    sem_minimo: 0,
  };
  let valor = 0;
  let lotesVencendo = 0;
  let lotesVencidos = 0;
  const contar = (c: CadastroEstoque) => {
    valor += c.valor;
    for (const l of c.lotes) {
      if (!l.validade) continue;
      const d = diasAte(l.validade, hoje);
      if (d < 0) lotesVencidos++;
      else if (d <= DIAS_VENCENDO) lotesVencendo++;
    }
  };
  for (const c of deInsumos.values()) {
    situacoes[situacaoDe(c)]++;
    contar(c);
  }
  for (const c of deFichas.values()) {
    situacoes[situacaoFicha(c)]++;
    contar(c);
  }

  return {
    hoje,
    margemMeta: negocio?.margemMeta ?? 30,
    produtos,
    produtosSemPreco,
    contas: saldos.size,
    saldo: [...saldos.values()].reduce((s, v) => s + v, 0),
    meses,
    recentes: recentes.map(({ fornecedor, pessoaNome, ...l }) => ({
      ...l,
      pessoa: fornecedor ?? pessoaNome,
    })),
    estoque: { situacoes, valor, lotesVencendo, lotesVencidos },
  };
}
