"use server";

import { refresh } from "next/cache";
import type { z } from "zod";

import { obterNegocioAtualId } from "@/lib/negocio-atual";

import {
  avulsoOp,
  concluirComprasOp,
  criarAvulsoOp,
  recomecarOp,
  salvarEscolhaOp,
  type esquemaAvulso,
  type esquemaConcluir,
  type esquemaEscolha,
} from "./operacoes";

// Marcar, ajustar e tirar da lista não chamam refresh(): a tela já mostra a mudança na hora
// (e não pisca a cada toque no mercado). Criar, recomeçar e concluir atualizam a página.

export async function salvarEscolha(dados: z.input<typeof esquemaEscolha>) {
  return salvarEscolhaOp(await obterNegocioAtualId(), dados);
}

export async function marcarAvulso(escolhaId: string, comprado: boolean) {
  return avulsoOp(await obterNegocioAtualId(), escolhaId, { comprado });
}

export async function excluirAvulso(escolhaId: string) {
  const r = await avulsoOp(await obterNegocioAtualId(), escolhaId, "excluir");
  if (r.ok) refresh();
  return r;
}

export async function criarAvulso(dados: z.input<typeof esquemaAvulso>) {
  const r = await criarAvulsoOp(await obterNegocioAtualId(), dados);
  if (r.ok) refresh();
  return r;
}

export async function recomecarLista() {
  const r = await recomecarOp(await obterNegocioAtualId());
  if (r.ok) refresh();
  return r;
}

export async function concluirCompras(dados: z.input<typeof esquemaConcluir>) {
  const r = await concluirComprasOp(await obterNegocioAtualId(), dados);
  if (r.ok) refresh();
  return r;
}
