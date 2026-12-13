import "server-only";

import { and, asc, eq, gte, inArray } from "drizzle-orm";

import { db } from "@/db";
import { clientes, encomendaItens, encomendas } from "@/db/schema";

import { carregarTudo } from "../../modulo-precificacao/receitas/dados";
import { hojeBr, somarDias, type Cliente, type Encomenda, type ProdutoCatalogo } from "./tipos";

/** Encomendas que interessam às telas: entrega a partir de ~13 meses atrás (e todas as futuras). */
export async function carregarEncomendas(negocioId: string, diasAtras = 400): Promise<Encomenda[]> {
  const desde = somarDias(hojeBr(), -diasAtras);
  const linhas = await db
    .select({
      e: encomendas,
      nomeAtual: clientes.nome,
      whatsapp: clientes.whatsapp,
    })
    .from(encomendas)
    .leftJoin(clientes, eq(clientes.id, encomendas.clienteId))
    .where(and(eq(encomendas.negocioId, negocioId), gte(encomendas.dataEntrega, desde)))
    .orderBy(asc(encomendas.dataEntrega), asc(encomendas.horaEntrega), asc(encomendas.numero));
  const ids = linhas.map((l) => l.e.id);
  const itens = ids.length
    ? await db
        .select()
        .from(encomendaItens)
        .where(inArray(encomendaItens.encomendaId, ids))
        .orderBy(asc(encomendaItens.ordem))
    : [];
  const porEncomenda = new Map<string, Encomenda["itens"]>();
  for (const i of itens) {
    const lista = porEncomenda.get(i.encomendaId) ?? [];
    lista.push({ fichaId: i.fichaId, nome: i.nome, quantidade: i.quantidade, precoUnitario: i.precoUnitario });
    porEncomenda.set(i.encomendaId, lista);
  }
  return linhas.map(({ e, nomeAtual, whatsapp }) => ({
    id: e.id,
    numero: e.numero,
    clienteId: e.clienteId,
    clienteNome: nomeAtual ?? e.clienteNome,
    clienteWhatsapp: whatsapp,
    dataPedido: e.dataPedido,
    dataEntrega: e.dataEntrega,
    horaEntrega: e.horaEntrega,
    tipoEntrega: e.tipoEntrega,
    endereco: e.endereco,
    producao: e.producao,
    taxaEntrega: e.taxaEntrega,
    desconto: e.desconto,
    descontoTipo: e.descontoTipo,
    valorRecebido: e.valorRecebido,
    total: e.total,
    obsCliente: e.obsCliente,
    obsInterna: e.obsInterna,
    entregueEm: e.entregueEm?.toISOString() ?? null,
    canceladaEm: e.canceladaEm?.toISOString() ?? null,
    itens: porEncomenda.get(e.id) ?? [],
  }));
}

export async function listarClientes(negocioId: string): Promise<Cliente[]> {
  const linhas = await db
    .select()
    .from(clientes)
    .where(eq(clientes.negocioId, negocioId))
    .orderBy(asc(clientes.nome));
  return linhas.map((c) => ({
    id: c.id,
    nome: c.nome,
    whatsapp: c.whatsapp,
    instagram: c.instagram,
    empresa: c.empresa,
    telefone: c.telefone,
    email: c.email,
    endereco: c.endereco,
    datas: c.datas ?? [],
    sabores: c.sabores ?? [],
    restricoes: c.restricoes ?? [],
    entregaPreferida: c.entregaPreferida,
    observacoes: c.observacoes,
  }));
}

/** Produtos do Precificar com o preço de venda calculado da ficha. */
export async function catalogoProdutos(negocioId: string): Promise<ProdutoCatalogo[]> {
  const { fichas, resultados } = await carregarTudo(negocioId);
  return fichas
    .filter((f) => f.tipo === "produto")
    .map((f) => {
      const p = resultados.get(f.id)?.preco;
      return { id: f.id, nome: f.nome, preco: p?.valido && p.preco > 0 ? Math.round(p.preco * 100) / 100 : null };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Tudo o que as telas de pedidos precisam. */
export async function carregarModulo(negocioId: string) {
  const [lista, cadastro, catalogo] = await Promise.all([
    carregarEncomendas(negocioId),
    listarClientes(negocioId),
    catalogoProdutos(negocioId),
  ]);
  return { encomendas: lista, clientes: cadastro, catalogo, hoje: hojeBr() };
}

