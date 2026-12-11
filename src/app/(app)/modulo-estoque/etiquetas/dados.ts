import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { categoriasFicha, etiquetasEmitidas, etiquetasProdutos, fichas, negocios } from "@/db/schema";
import { configCompleta } from "@/lib/etiquetas";

import { listarApoio } from "../_comum/dados";

import type { DadosEtiquetas, EtiquetaEmitida } from "./tipos";

const HISTORICO_MAX = 1000;

const colunasEmitida = {
  id: etiquetasEmitidas.id,
  produtoId: etiquetasEmitidas.produtoId,
  nome: etiquetasEmitidas.nome,
  conservacao: etiquetasEmitidas.conservacao,
  manipuladoEm: etiquetasEmitidas.manipuladoEm,
  validadeEm: etiquetasEmitidas.validadeEm,
  responsavel: etiquetasEmitidas.responsavel,
  lote: etiquetasEmitidas.lote,
  quantidade: etiquetasEmitidas.quantidade,
  instrucao: etiquetasEmitidas.instrucao,
  copias: etiquetasEmitidas.copias,
  criadoEm: etiquetasEmitidas.criadoEm,
};

type Datas = "manipuladoEm" | "validadeEm" | "criadoEm";
type LinhaEmitida = Omit<EtiquetaEmitida, Datas> & Record<Datas, Date>;

const paraEmitida = (e: LinhaEmitida): EtiquetaEmitida => ({
  ...e,
  manipuladoEm: e.manipuladoEm.toISOString(),
  validadeEm: e.validadeEm.toISOString(),
  criadoEm: e.criadoEm.toISOString(),
});

/** Produtos, fichas para importar, histórico, posições, responsáveis e configuração do papel. */
export async function carregarEtiquetas(negocioId: string, usuario: string): Promise<DadosEtiquetas> {
  const [produtos, listaFichas, historico, apoio, [negocio]] = await Promise.all([
    db
      .select({
        id: etiquetasProdutos.id,
        fichaId: etiquetasProdutos.fichaId,
        nomeProprio: etiquetasProdutos.nome,
        nomeFicha: fichas.nome,
        tipo: fichas.tipo,
        conservacao: etiquetasProdutos.conservacao,
        ambiente: etiquetasProdutos.prazoAmbienteH,
        resfriado: etiquetasProdutos.prazoResfriadoH,
        congelado: etiquetasProdutos.prazoCongeladoH,
        instrucao: etiquetasProdutos.instrucao,
      })
      .from(etiquetasProdutos)
      .leftJoin(fichas, eq(fichas.id, etiquetasProdutos.fichaId))
      .where(eq(etiquetasProdutos.negocioId, negocioId)),
    db
      .select({ id: fichas.id, nome: fichas.nome, tipo: fichas.tipo, categoria: categoriasFicha.nome })
      .from(fichas)
      .leftJoin(categoriasFicha, eq(categoriasFicha.id, fichas.categoriaId))
      .where(eq(fichas.negocioId, negocioId))
      .orderBy(asc(fichas.nome)),
    db
      .select(colunasEmitida)
      .from(etiquetasEmitidas)
      .where(eq(etiquetasEmitidas.negocioId, negocioId))
      .orderBy(desc(etiquetasEmitidas.criadoEm))
      .limit(HISTORICO_MAX),
    listarApoio(negocioId),
    db
      .select({ nome: negocios.nome, config: negocios.etiquetasConfig })
      .from(negocios)
      .where(eq(negocios.id, negocioId)),
  ]);

  const nomes = new Set<string>();
  const responsaveis = [usuario, ...apoio.responsaveis.map((r) => r.nome)].filter((n) => {
    const chave = n.trim().toLowerCase();
    if (!chave || nomes.has(chave)) return false;
    nomes.add(chave);
    return true;
  });

  return {
    produtos: produtos
      .map((p) => ({
        id: p.id,
        fichaId: p.fichaId,
        origem: p.tipo,
        nome: p.nomeFicha ?? p.nomeProprio ?? "Sem nome",
        conservacao: p.conservacao,
        prazos: { ambiente: p.ambiente, resfriado: p.resfriado, congelado: p.congelado },
        instrucao: p.instrucao,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    fichas: listaFichas,
    historico: historico.map(paraEmitida),
    posicoes: apoio.posicoes,
    responsaveis,
    config: configCompleta(negocio?.config),
    negocio: negocio?.nome ?? "",
  };
}

/** Uma etiqueta impressa (página do QR de rastreio). */
export async function carregarEmitida(negocioId: string, emissaoId: string) {
  const [e] = await db
    .select(colunasEmitida)
    .from(etiquetasEmitidas)
    .where(and(eq(etiquetasEmitidas.id, emissaoId), eq(etiquetasEmitidas.negocioId, negocioId)))
    .limit(1);
  return e ? paraEmitida(e) : null;
}
