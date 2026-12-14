import "server-only";

import { and, asc, eq, gte, inArray } from "drizzle-orm";

import { db } from "@/db";
import { bairrosEntrega, clientes, encomendaItens, encomendas, entregadores, negocios } from "@/db/schema";
import { urlPublica } from "@/lib/r2";

import { carregarTudo } from "../../modulo-precificacao/receitas/dados";
import { configCompleta, type ContextoEntrega } from "./entregas";
import { hojeBr, somarDias, type Cliente, type Encomenda, type ProdutoCatalogo } from "./tipos";

/** Encomendas que interessam às telas: entrega a partir de ~13 meses atrás (e todas as futuras). */
export async function carregarEncomendas(negocioId: string, diasAtras = 400, apenasId?: string): Promise<Encomenda[]> {
  const desde = somarDias(hojeBr(), -diasAtras);
  const linhas = await db
    .select({
      e: encomendas,
      nomeAtual: clientes.nome,
      whatsapp: clientes.whatsapp,
    })
    .from(encomendas)
    .leftJoin(clientes, eq(clientes.id, encomendas.clienteId))
    .where(
      and(
        eq(encomendas.negocioId, negocioId),
        apenasId ? eq(encomendas.id, apenasId) : gte(encomendas.dataEntrega, desde),
      ),
    )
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
    formaPagamento: e.formaPagamento,
    entregadorId: e.entregadorId,
    bairroId: e.bairroId,
    acertoId: e.acertoId,
    recebidoPor: e.recebidoPor,
    comprovanteFoto: e.comprovanteFoto ? urlPublica(e.comprovanteFoto) : null,
    comprovanteObs: e.comprovanteObs,
  }));
}

/** Uma encomenda do negócio (qualquer data), ou null. */
export async function carregarEncomenda(negocioId: string, id: string) {
  const [e] = await carregarEncomendas(negocioId, 0, id);
  return e ?? null;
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
    endereco: c.endereco,
    enderecoPartes: c.enderecoPartes,
    datas: c.datas ?? [],
  }));
}

/** Produtos do Precificar com o preço da ficha: o preço final escolhido ou, sem ele, o calculado. */
export async function catalogoProdutos(negocioId: string): Promise<ProdutoCatalogo[]> {
  const { fichas, resultados } = await carregarTudo(negocioId);
  return fichas
    .filter((f) => f.tipo === "produto")
    .map((f) => {
      if (f.precoFinal && f.precoFinal > 0) return { id: f.id, nome: f.nome, preco: f.precoFinal };
      const p = resultados.get(f.id)?.preco;
      return { id: f.id, nome: f.nome, preco: p?.valido && p.preco > 0 ? Math.round(p.preco * 100) / 100 : null };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Entregadores, bairros e a forma de cobrar a taxa. */
export async function carregarContextoEntrega(negocioId: string): Promise<ContextoEntrega> {
  const [ents, bairros, [neg]] = await Promise.all([
    db.select().from(entregadores).where(eq(entregadores.negocioId, negocioId)).orderBy(asc(entregadores.nome)),
    db.select().from(bairrosEntrega).where(eq(bairrosEntrega.negocioId, negocioId)).orderBy(asc(bairrosEntrega.nome)),
    db.select({ c: negocios.entregasConfig }).from(negocios).where(eq(negocios.id, negocioId)),
  ]);
  return {
    entregadores: ents.map((e) => ({
      id: e.id,
      nome: e.nome,
      telefone: e.telefone,
      modo: e.modo,
      valorEntrega: e.valorEntrega,
      diaria: e.diaria,
      observacao: e.observacao,
      ativo: e.ativo,
    })),
    bairros: bairros.map((b) => ({ id: b.id, nome: b.nome, taxa: b.taxa, pagamento: b.pagamento })),
    config: configCompleta(neg?.c),
  };
}

/** Tudo o que as telas de pedidos precisam. */
export async function carregarModulo(negocioId: string) {
  const [lista, cadastro, catalogo, entrega] = await Promise.all([
    carregarEncomendas(negocioId),
    listarClientes(negocioId),
    catalogoProdutos(negocioId),
    carregarContextoEntrega(negocioId),
  ]);
  return { encomendas: lista, clientes: cadastro, catalogo, entrega, hoje: hojeBr() };
}

