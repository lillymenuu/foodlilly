"use server";

import { refresh } from "next/cache";
import type { z } from "zod";

import { obterNegocioAtualId } from "@/lib/negocio-atual";
import type { ResultadoSalvar } from "@/lib/validacao";

import {
  baixaOp,
  criarPosicaoOp,
  excluirPosicaoOp,
  renomearPosicaoOp,
  entradaOp,
  movimentosOp,
  producaoOp,
  removerOp,
  salvarCadastroOp,
  transferirOp,
  type esquemaBaixa,
  type esquemaCadastro,
  type esquemaEntrada,
  type esquemaProducao,
  type esquemaTransferencia,
  type MovimentoLista,
} from "./operacoes";

export type { MovimentoLista };
export type { ResumoProducao } from "./operacoes";

/** Atualiza a tela quando a operação deu certo. */
function depois<R extends ResultadoSalvar>(r: R) {
  if (r.ok) refresh();
  return r;
}

export async function criarPosicao(nome: string) {
  return depois(await criarPosicaoOp(await obterNegocioAtualId(), nome));
}

export async function salvarCadastroEstoque(dados: z.input<typeof esquemaCadastro>) {
  return depois(await salvarCadastroOp(await obterNegocioAtualId(), dados));
}

export async function removerDoEstoque(itemId: string) {
  return depois(await removerOp(await obterNegocioAtualId(), itemId));
}

export async function registrarEntrada(dados: z.input<typeof esquemaEntrada>) {
  return depois(await entradaOp(await obterNegocioAtualId(), dados));
}

export async function registrarBaixa(dados: z.input<typeof esquemaBaixa>) {
  return depois(await baixaOp(await obterNegocioAtualId(), dados));
}

export async function transferirEstoque(dados: z.input<typeof esquemaTransferencia>) {
  return depois(await transferirOp(await obterNegocioAtualId(), dados));
}

export async function listarMovimentos(itemId: string): Promise<MovimentoLista[]> {
  return movimentosOp(await obterNegocioAtualId(), itemId);
}

export async function registrarProducao(dados: z.input<typeof esquemaProducao>) {
  return depois(await producaoOp(await obterNegocioAtualId(), dados));
}

export async function renomearPosicao(posicaoId: string, nome: string) {
  return depois(await renomearPosicaoOp(await obterNegocioAtualId(), posicaoId, nome));
}

export async function excluirPosicao(posicaoId: string) {
  return depois(await excluirPosicaoOp(await obterNegocioAtualId(), posicaoId));
}
