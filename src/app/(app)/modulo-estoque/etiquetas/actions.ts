"use server";

import { refresh } from "next/cache";
import type { z } from "zod";

import type { ConfigEtiquetas } from "@/lib/etiquetas";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import {
  excluirProdutoOp,
  importarFichasOp,
  registrarEmissaoOp,
  salvarConfigOp,
  salvarProdutoOp,
  type esquemaEmissoes,
  type esquemaProduto,
} from "./operacoes";

async function comRefresh<T extends { ok: boolean }>(r: Promise<T>) {
  const resultado = await r;
  if (resultado.ok) refresh();
  return resultado;
}

export async function salvarProduto(dados: z.input<typeof esquemaProduto>) {
  return comRefresh(salvarProdutoOp(await obterNegocioAtualId(), dados));
}

export async function excluirProduto(produtoId: string) {
  return comRefresh(excluirProdutoOp(await obterNegocioAtualId(), produtoId));
}

export async function importarFichas(fichaIds: string[]) {
  return comRefresh(importarFichasOp(await obterNegocioAtualId(), fichaIds));
}

export async function salvarConfig(dados: ConfigEtiquetas) {
  return comRefresh(salvarConfigOp(await obterNegocioAtualId(), dados));
}

export async function registrarEmissao(dados: z.input<typeof esquemaEmissoes>) {
  return comRefresh(registrarEmissaoOp(await obterNegocioAtualId(), dados));
}
