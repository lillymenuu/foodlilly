"use server";

import { z } from "zod";

import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarMovimentosDesde } from "./dados";
import type { MovimentoRelatorio } from "./tipos";

const esquemaData = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

/** Movimentos do negócio atual desde a data (relatórios por período). */
export async function movimentosDoPeriodo(
  inicio: string,
): Promise<{ ok: true; movimentos: MovimentoRelatorio[] } | { ok: false; erro: string }> {
  const data = esquemaData.safeParse(inicio);
  if (!data.success) return { ok: false, erro: "Data inicial inválida." };
  const negocioId = await obterNegocioAtualId();
  return { ok: true, movimentos: await carregarMovimentosDesde(negocioId, data.data) };
}
