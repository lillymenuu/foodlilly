import "server-only";

import { and, asc, desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { categoriasFinanceiras, contasBancarias, encomendas, lancamentos, type FORMAS_PAGAMENTO } from "@/db/schema";

import { principalPorChave } from "../../modulo-financeiro/contas/catalogo-categorias";
import { hojeBr } from "./tipos";

type Forma = (typeof FORMAS_PAGAMENTO)[number];

/** Subcategoria do Financeiro onde entram os recebimentos das encomendas (Vendas › Encomendas). */
export const SUBCATEGORIA_ENCOMENDAS = "Encomendas";

const centavos = (v: number) => Math.round(v * 100) / 100;

/** Vendas › Encomendas do negócio (cria a principal e a subcategoria se faltarem). */
async function categoriaEncomendas(negocioId: string) {
  const info = principalPorChave("vendas")!;
  const acharPrincipal = () =>
    db
      .select({ id: categoriasFinanceiras.id })
      .from(categoriasFinanceiras)
      .where(and(eq(categoriasFinanceiras.negocioId, negocioId), eq(categoriasFinanceiras.chave, "vendas")));
  let [principal] = await acharPrincipal();
  if (!principal) {
    await db
      .insert(categoriasFinanceiras)
      .values({ negocioId, grupo: info.grupo, nome: info.nome, chave: info.chave })
      .onConflictDoNothing();
    [principal] = await acharPrincipal();
  }
  const acharSub = () =>
    db
      .select({ id: categoriasFinanceiras.id })
      .from(categoriasFinanceiras)
      .where(
        and(
          eq(categoriasFinanceiras.paiId, principal.id),
          sql`lower(${categoriasFinanceiras.nome}) = ${SUBCATEGORIA_ENCOMENDAS.toLowerCase()}`,
        ),
      );
  let [sub] = await acharSub();
  if (!sub) {
    await db
      .insert(categoriasFinanceiras)
      .values({ negocioId, grupo: info.grupo, nome: SUBCATEGORIA_ENCOMENDAS, paiId: principal.id })
      .onConflictDoNothing();
    [sub] = await acharSub();
  }
  return sub.id;
}

export type ResultadoFinanceiro =
  | { situacao: "igual" | "lancado" | "ajustado" }
  /** Sem conta no Financeiro: o valor entra quando houver conta e a encomenda receber de novo. */
  | { situacao: "sem_conta" };

/**
 * Deixa os recebimentos da encomenda no Financeiro iguais ao valor recebido
 * (cancelada = zero). A diferença a mais vira um recebimento pago, na conta padrão,
 * em Vendas › Encomendas; a diferença a menos sai dos lançamentos mais recentes.
 */
export async function sincronizarRecebido(
  negocioId: string,
  encomendaId: string,
  opcoes: { forma?: Forma | null; data?: string } = {},
): Promise<ResultadoFinanceiro> {
  const [e] = await db
    .select({
      numero: encomendas.numero,
      clienteNome: encomendas.clienteNome,
      valorRecebido: encomendas.valorRecebido,
      canceladaEm: encomendas.canceladaEm,
      formaPagamento: encomendas.formaPagamento,
    })
    .from(encomendas)
    .where(and(eq(encomendas.id, encomendaId), eq(encomendas.negocioId, negocioId)));
  if (!e) return { situacao: "igual" };
  const ligados = await db
    .select({ id: lancamentos.id, valor: lancamentos.valor })
    .from(lancamentos)
    .where(and(eq(lancamentos.negocioId, negocioId), eq(lancamentos.encomendaId, encomendaId)))
    .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm));
  const alvo = e.canceladaEm ? 0 : e.valorRecebido;
  const diferenca = centavos(alvo - ligados.reduce((s, l) => s + l.valor, 0));
  if (Math.abs(diferenca) < 0.005) return { situacao: "igual" };

  if (diferenca > 0) {
    const [conta] = await db
      .select({ id: contasBancarias.id })
      .from(contasBancarias)
      .where(eq(contasBancarias.negocioId, negocioId))
      .orderBy(desc(contasBancarias.padrao), asc(contasBancarias.criadoEm))
      .limit(1);
    if (!conta) return { situacao: "sem_conta" };
    await db.insert(lancamentos).values({
      negocioId,
      contaId: conta.id,
      grupo: "recebimentos",
      categoriaId: await categoriaEncomendas(negocioId),
      data: opcoes.data ?? hojeBr(),
      valor: diferenca,
      descricao: `Encomenda #${e.numero}`,
      pessoaNome: e.clienteNome,
      formaPagamento: opcoes.forma ?? e.formaPagamento ?? null,
      pago: true,
      encomendaId,
    });
    return { situacao: "lancado" };
  }

  // Recebeu menos (correção ou cancelamento): tira dos lançamentos mais recentes.
  let sobra = -diferenca;
  const operacoes = [];
  for (const l of ligados) {
    if (sobra < 0.005) break;
    if (l.valor <= sobra + 0.005) {
      operacoes.push(db.delete(lancamentos).where(eq(lancamentos.id, l.id)));
      sobra = centavos(sobra - l.valor);
    } else {
      operacoes.push(
        db
          .update(lancamentos)
          .set({ valor: centavos(l.valor - sobra), atualizadoEm: new Date() })
          .where(eq(lancamentos.id, l.id)),
      );
      sobra = 0;
    }
  }
  if (operacoes.length) await db.batch(operacoes as [(typeof operacoes)[number], ...typeof operacoes]);
  return { situacao: "ajustado" };
}

/** Mesma conta, sem derrubar a ação da encomenda se o Financeiro falhar. */
export async function sincronizarSemFalhar(...args: Parameters<typeof sincronizarRecebido>) {
  try {
    return await sincronizarRecebido(...args);
  } catch (erro) {
    console.error("Erro ao lançar a encomenda no Financeiro", erro);
    return null;
  }
}

/** Aviso para a tela quando o recebimento não pôde ir para o Financeiro. */
export function avisoFinanceiro(r: ResultadoFinanceiro | null) {
  if (r === null) return "O valor recebido não foi lançado no Financeiro. Tente salvar de novo.";
  if (r.situacao === "sem_conta") return "Cadastre uma conta no Financeiro para os recebimentos das encomendas entrarem lá.";
  return undefined;
}
