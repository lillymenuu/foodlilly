"use server";

import { and, asc, eq, max } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import {
  bairrosEntrega,
  clientes,
  encomendaEventos,
  encomendaItens,
  encomendas,
  ENTREGAS,
  entregadores,
  fichas,
  FORMAS_PAGAMENTO,
  PRODUCAO_ENCOMENDA,
} from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";
import { formatarMoeda } from "@/lib/numero-br";
import { errosPorCampo, type ResultadoSalvar } from "@/lib/validacao";

import { FORMAS as ROTULO_FORMA } from "../../modulo-financeiro/gastos-recebimentos/tipos";
import { avisoFinanceiro, sincronizarSemFalhar } from "./financeiro";
import { dataBr, LIMITES, PRODUCAO, textoEndereco, totais } from "./tipos";

const FALHA = { ok: false as const, mensagem: "Não foi possível salvar. Tente novamente." };
const NAO_ENCONTRADA = { ok: false as const, mensagem: "Encomenda não encontrada. Ela pode ter sido excluída." };

const textoOpcional = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`);
const valor = z.number().min(0, "Valor inválido.").max(LIMITES.valor, "Valor muito alto.");
const dataIso = (msg: string) => z.iso.date({ error: msg });

// ------------------------------------------------------------------ Clientes

const esquemaCliente = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(LIMITES.nome, "Nome muito longo."),
  whatsapp: z.string().transform((v) => v.replace(/\D/g, "")).refine((v) => !v || (v.length >= 10 && v.length <= 13), "WhatsApp inválido."),
  endereco: z
    .object({
      cep: z.string().transform((v) => v.replace(/\D/g, "")).refine((v) => !v || v.length === 8, "CEP inválido."),
      rua: textoOpcional(150),
      numero: textoOpcional(20),
      bairro: textoOpcional(100),
      cidade: textoOpcional(100),
      uf: z.string().trim().toUpperCase().refine((v) => !v || /^[A-Z]{2}$/.test(v), "UF inválida."),
      complemento: textoOpcional(100),
      lat: z.number().min(-90).max(90).nullable().optional(),
      lon: z.number().min(-180).max(180).nullable().optional(),
    })
    .nullable(),
  datas: z
    .array(
      z.object({
        descricao: z.string().trim().min(1, "Descreva a data (ex.: aniversário).").max(60),
        dia: z.int().min(1).max(31),
        mes: z.int().min(1).max(12),
        ano: z.int().min(1900).max(2100).nullable().optional(),
      }),
    )
    .max(LIMITES.datas),
});
export type DadosCliente = z.input<typeof esquemaCliente>;

export async function salvarCliente(
  dados: DadosCliente,
  id?: string,
): Promise<ResultadoSalvar & { id?: string; nome?: string }> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaCliente.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  const d = v.data;
  const partes = d.endereco && textoEndereco(d.endereco) ? d.endereco : null;
  const colunas = {
    nome: d.nome,
    whatsapp: d.whatsapp || null,
    endereco: partes ? textoEndereco(partes) : null,
    enderecoPartes: partes,
    datas: d.datas.map((x) => ({ descricao: x.descricao, dia: x.dia, mes: x.mes, ano: x.ano ?? null })),
    atualizadoEm: new Date(),
  };
  try {
    if (id) {
      const r = await db
        .update(clientes)
        .set(colunas)
        .where(and(eq(clientes.id, id), eq(clientes.negocioId, negocioId)))
        .returning({ id: clientes.id });
      if (!r.length) return { ok: false, mensagem: "Cliente não encontrado." };
      refresh();
      return { ok: true, id, nome: d.nome };
    }
    const [novo] = await db.insert(clientes).values({ ...colunas, negocioId }).returning({ id: clientes.id });
    refresh();
    return { ok: true, id: novo.id, nome: d.nome };
  } catch (e) {
    console.error("Erro ao salvar cliente", e);
    return FALHA;
  }
}

/** As encomendas do cliente ficam, com o nome guardado no pedido. */
export async function excluirCliente(id: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const [c] = await db
      .select({ nome: clientes.nome })
      .from(clientes)
      .where(and(eq(clientes.id, id), eq(clientes.negocioId, negocioId)));
    if (!c) return { ok: false, mensagem: "Cliente não encontrado." };
    await db.batch([
      db
        .update(encomendas)
        .set({ clienteNome: c.nome })
        .where(and(eq(encomendas.clienteId, id), eq(encomendas.negocioId, negocioId))),
      db.delete(clientes).where(and(eq(clientes.id, id), eq(clientes.negocioId, negocioId))),
    ]);
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao excluir cliente", e);
    return { ok: false, mensagem: "Não foi possível excluir. Tente novamente." };
  }
}

// ------------------------------------------------------------------ Encomendas

const esquemaEncomenda = z
  .object({
    clienteId: z.string(),
    dataPedido: dataIso("Informe a data do pedido."),
    dataEntrega: dataIso("Informe a data de entrega."),
    horaEntrega: z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (ex.: 14:30)."),
    tipoEntrega: z.enum([...ENTREGAS, ""]),
    endereco: textoOpcional(300),
    entregadorId: z.string().optional(),
    bairroId: z.string().optional(),
    producao: z.enum(PRODUCAO_ENCOMENDA),
    itens: z
      .array(
        z.object({
          fichaId: z.uuid().nullable(),
          nome: z.string().trim().min(1, "Diga o que é cada item.").max(LIMITES.texto),
          quantidade: z.number().positive("Quantidade maior que zero.").max(LIMITES.quantidade),
          precoUnitario: valor,
        }),
      )
      .min(1, "Adicione pelo menos um item.")
      .max(LIMITES.itens),
    taxaEntrega: valor,
    desconto: valor,
    descontoTipo: z.enum(["valor", "percentual"]),
    valorRecebido: valor,
    /** Forma do valor recebido agora (vai para o Financeiro); vazio = não informada. */
    formaPagamento: z.enum([...FORMAS_PAGAMENTO, ""]).optional(),
    obsCliente: textoOpcional(LIMITES.observacao),
    obsInterna: textoOpcional(LIMITES.observacao),
  })
  .refine((d) => d.descontoTipo !== "percentual" || d.desconto <= 100, {
    path: ["desconto"],
    message: "Desconto de até 100%.",
  });
export type DadosEncomenda = z.input<typeof esquemaEncomenda>;

async function evento(encomendaId: string, tipo: string, descricao: string) {
  await db.insert(encomendaEventos).values({ encomendaId, tipo, descricao });
}

/** Confere o cliente e os produtos do negócio; monta as colunas gravadas. */
const falhaPreparo = (mensagem: string, campo: string, texto: string) => ({
  erro: { ok: false as const, mensagem, erros: { [campo]: texto } as Record<string, string> },
});

async function preparar(negocioId: string, d: z.output<typeof esquemaEncomenda>) {
  let cliente: { id: string; nome: string } | null = null;
  if (d.clienteId) {
    const [c] = await db
      .select({ id: clientes.id, nome: clientes.nome })
      .from(clientes)
      .where(and(eq(clientes.id, d.clienteId), eq(clientes.negocioId, negocioId)));
    if (!c) return falhaPreparo("Cliente não encontrado.", "clienteId", "Escolha o cliente.");
    cliente = c;
  }
  const idsFichas = [...new Set(d.itens.map((i) => i.fichaId).filter((x): x is string => !!x))];
  const validas = new Set(
    idsFichas.length
      ? (
          await db
            .select({ id: fichas.id })
            .from(fichas)
            .where(eq(fichas.negocioId, negocioId))
        ).map((f) => f.id)
      : [],
  );
  const itens = d.itens.map((i) => ({ ...i, fichaId: i.fichaId && validas.has(i.fichaId) ? i.fichaId : null }));
  // Entregador e bairro só valem na entrega e precisam ser do negócio.
  const ehEntrega = d.tipoEntrega === "entrega";
  let entregadorId: string | null = null;
  let bairroId: string | null = null;
  if (ehEntrega && d.entregadorId) {
    const [x] = await db
      .select({ id: entregadores.id })
      .from(entregadores)
      .where(and(eq(entregadores.id, d.entregadorId), eq(entregadores.negocioId, negocioId)));
    if (!x) return falhaPreparo("Entregador não encontrado.", "entregadorId", "Escolha o entregador.");
    entregadorId = x.id;
  }
  if (ehEntrega && d.bairroId) {
    const [x] = await db
      .select({ id: bairrosEntrega.id })
      .from(bairrosEntrega)
      .where(and(eq(bairrosEntrega.id, d.bairroId), eq(bairrosEntrega.negocioId, negocioId)));
    if (!x) return falhaPreparo("Bairro não encontrado.", "bairroId", "Escolha o bairro.");
    bairroId = x.id;
  }
  const { total } = totais({ itens, taxaEntrega: d.taxaEntrega, desconto: d.desconto, descontoTipo: d.descontoTipo });
  return {
    itens,
    colunas: {
      clienteId: cliente?.id ?? null,
      clienteNome: cliente?.nome ?? null,
      dataPedido: d.dataPedido,
      dataEntrega: d.dataEntrega,
      horaEntrega: d.horaEntrega || null,
      tipoEntrega: d.tipoEntrega || null,
      endereco: ehEntrega ? d.endereco || null : null,
      entregadorId,
      bairroId,
      producao: d.producao,
      taxaEntrega: d.taxaEntrega,
      desconto: d.desconto,
      descontoTipo: d.descontoTipo,
      valorRecebido: Math.min(d.valorRecebido, total),
      total,
      obsCliente: d.obsCliente || null,
      obsInterna: d.obsInterna || null,
      // Só troca a forma guardada quando uma foi escolhida.
      ...(d.formaPagamento ? { formaPagamento: d.formaPagamento } : {}),
    },
  };
}

export async function salvarEncomenda(
  dados: DadosEncomenda,
  id?: string,
): Promise<ResultadoSalvar & { numero?: number; aviso?: string }> {
  const negocioId = await obterNegocioAtualId();
  const v = esquemaEncomenda.safeParse(dados);
  if (!v.success) return { ok: false, mensagem: "Confira os campos destacados.", erros: errosPorCampo(v.error) };
  try {
    const p = await preparar(negocioId, v.data);
    if ("erro" in p) return p.erro!;
    const linhasItens = (encomendaId: string) =>
      p.itens.map((i, ordem) => ({ encomendaId, ordem, fichaId: i.fichaId, nome: i.nome, quantidade: i.quantidade, precoUnitario: i.precoUnitario }));

    if (id) {
      const [antes] = await db
        .select()
        .from(encomendas)
        .where(and(eq(encomendas.id, id), eq(encomendas.negocioId, negocioId)));
      if (!antes) return NAO_ENCONTRADA;
      await db.batch([
        db.update(encomendas).set({ ...p.colunas, atualizadoEm: new Date() }).where(eq(encomendas.id, id)),
        db.delete(encomendaItens).where(eq(encomendaItens.encomendaId, id)),
        db.insert(encomendaItens).values(linhasItens(id)),
      ]);
      const mudancas: [string, string][] = [];
      if (antes.producao !== p.colunas.producao) mudancas.push(["producao", `Produção: ${PRODUCAO[p.colunas.producao].rotulo}`]);
      if (antes.dataEntrega !== p.colunas.dataEntrega || antes.horaEntrega !== p.colunas.horaEntrega)
        mudancas.push(["entrega", `Entrega mudou para ${dataBr(p.colunas.dataEntrega)}${p.colunas.horaEntrega ? ` às ${p.colunas.horaEntrega}` : ""}`]);
      if (antes.valorRecebido !== p.colunas.valorRecebido)
        mudancas.push(["pagamento", `Recebido: ${formatarMoeda(p.colunas.valorRecebido)} de ${formatarMoeda(p.colunas.total)}`]);
      else if (antes.total !== p.colunas.total) mudancas.push(["edicao", `Total alterado para ${formatarMoeda(p.colunas.total)}`]);
      if (!mudancas.length) mudancas.push(["edicao", "Encomenda editada"]);
      for (const [tipo, texto] of mudancas) await evento(id, tipo, texto);
      const fin = await sincronizarSemFalhar(negocioId, id, { forma: v.data.formaPagamento || null });
      refresh();
      return { ok: true, numero: antes.numero, aviso: avisoFinanceiro(fin) };
    }

    // Número sequencial do negócio; se dois pedidos chegarem juntos, tenta de novo.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const [{ ultimo }] = await db
        .select({ ultimo: max(encomendas.numero) })
        .from(encomendas)
        .where(eq(encomendas.negocioId, negocioId));
      const numero = (ultimo ?? 0) + 1;
      try {
        const [nova] = await db
          .insert(encomendas)
          .values({ ...p.colunas, negocioId, numero })
          .returning({ id: encomendas.id });
        await db.batch([
          db.insert(encomendaItens).values(linhasItens(nova.id)),
          db.insert(encomendaEventos).values({ encomendaId: nova.id, tipo: "criada", descricao: `Encomenda criada · ${formatarMoeda(p.colunas.total)}` }),
          ...(p.colunas.valorRecebido > 0
            ? [db.insert(encomendaEventos).values({ encomendaId: nova.id, tipo: "pagamento", descricao: `Recebido: ${formatarMoeda(p.colunas.valorRecebido)} de ${formatarMoeda(p.colunas.total)}` })]
            : []),
        ]);
        const fin = await sincronizarSemFalhar(negocioId, nova.id, { forma: v.data.formaPagamento || null });
        refresh();
        return { ok: true, numero, aviso: avisoFinanceiro(fin) };
      } catch (e) {
        const codigo = (e as { cause?: { code?: string }; code?: string })?.cause?.code ?? (e as { code?: string })?.code;
        if (codigo !== "23505") throw e;
      }
    }
    return FALHA;
  } catch (e) {
    console.error("Erro ao salvar encomenda", e);
    return FALHA;
  }
}

async function daEncomenda(negocioId: string, id: string) {
  const [e] = await db
    .select({ id: encomendas.id, total: encomendas.total, numero: encomendas.numero, acertoId: encomendas.acertoId })
    .from(encomendas)
    .where(and(eq(encomendas.id, id), eq(encomendas.negocioId, negocioId)));
  return e;
}

export async function mudarProducao(id: string, producao: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  const p = z.enum(PRODUCAO_ENCOMENDA).safeParse(producao);
  if (!p.success) return FALHA;
  try {
    if (!(await daEncomenda(negocioId, id))) return NAO_ENCONTRADA;
    await db.update(encomendas).set({ producao: p.data, atualizadoEm: new Date() }).where(eq(encomendas.id, id));
    await evento(id, "producao", `Produção: ${PRODUCAO[p.data].rotulo}`);
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao mudar produção", e);
    return FALHA;
  }
}

/** Marca (ou desfaz) a entrega. Entregar também marca a produção como pronta. */
export async function marcarEntregue(id: string, entregue: boolean): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const enc = await daEncomenda(negocioId, id);
    if (!enc) return NAO_ENCONTRADA;
    if (!entregue && enc.acertoId)
      return { ok: false, mensagem: "Esta entrega já foi paga num acerto com o entregador. Desfaça o acerto antes." };
    await db
      .update(encomendas)
      .set(entregue ? { entregueEm: new Date(), producao: "pronto", atualizadoEm: new Date() } : { entregueEm: null, atualizadoEm: new Date() })
      .where(eq(encomendas.id, id));
    await evento(id, "entrega", entregue ? "Marcada como entregue" : "Entrega desfeita");
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao marcar entrega", e);
    return FALHA;
  }
}

export async function cancelarEncomenda(id: string, cancelar: boolean): Promise<ResultadoSalvar & { aviso?: string }> {
  const negocioId = await obterNegocioAtualId();
  try {
    if (!(await daEncomenda(negocioId, id))) return NAO_ENCONTRADA;
    await db
      .update(encomendas)
      .set({ canceladaEm: cancelar ? new Date() : null, atualizadoEm: new Date() })
      .where(eq(encomendas.id, id));
    await evento(id, "cancelamento", cancelar ? "Encomenda cancelada" : "Encomenda reativada");
    // Cancelada sai do Financeiro; reativada volta com o que já tinha recebido.
    const fin = await sincronizarSemFalhar(negocioId, id);
    refresh();
    return { ok: true, aviso: avisoFinanceiro(fin) };
  } catch (e) {
    console.error("Erro ao cancelar encomenda", e);
    return FALHA;
  }
}

/** Recebe o que falta (o total inteiro fica pago). */
export async function receberRestante(id: string, forma?: string): Promise<ResultadoSalvar & { aviso?: string }> {
  const negocioId = await obterNegocioAtualId();
  const f = z.enum(FORMAS_PAGAMENTO).optional().safeParse(forma || undefined);
  if (!f.success) return { ok: false, mensagem: "Forma de pagamento inválida." };
  try {
    const e = await daEncomenda(negocioId, id);
    if (!e) return NAO_ENCONTRADA;
    await db
      .update(encomendas)
      .set({ valorRecebido: e.total, ...(f.data ? { formaPagamento: f.data } : {}), atualizadoEm: new Date() })
      .where(eq(encomendas.id, id));
    await evento(id, "pagamento", `Pago: ${formatarMoeda(e.total)}${f.data ? ` (${ROTULO_FORMA[f.data]})` : ""}`);
    const fin = await sincronizarSemFalhar(negocioId, id, { forma: f.data ?? null });
    refresh();
    return { ok: true, aviso: avisoFinanceiro(fin) };
  } catch (err) {
    console.error("Erro ao receber encomenda", err);
    return FALHA;
  }
}

export async function excluirEncomenda(id: string): Promise<ResultadoSalvar> {
  const negocioId = await obterNegocioAtualId();
  try {
    const r = await db
      .delete(encomendas)
      .where(and(eq(encomendas.id, id), eq(encomendas.negocioId, negocioId)))
      .returning({ id: encomendas.id });
    if (!r.length) return NAO_ENCONTRADA;
    refresh();
    return { ok: true };
  } catch (e) {
    console.error("Erro ao excluir encomenda", e);
    return { ok: false, mensagem: "Não foi possível excluir. Tente novamente." };
  }
}

export type Evento = { id: string; tipo: string; descricao: string; criadoEm: string };

export async function linhaDoTempo(id: string): Promise<Evento[]> {
  const negocioId = await obterNegocioAtualId();
  if (!(await daEncomenda(negocioId, id))) return [];
  const linhas = await db
    .select()
    .from(encomendaEventos)
    .where(eq(encomendaEventos.encomendaId, id))
    .orderBy(asc(encomendaEventos.criadoEm));
  return linhas.map((l) => ({ id: l.id, tipo: l.tipo, descricao: l.descricao, criadoEm: l.criadoEm.toISOString() }));
}
