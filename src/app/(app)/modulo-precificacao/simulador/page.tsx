import { Suspense } from "react";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { negocios, simulacoes } from "@/db/schema";
import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { carregarTudo, listarCategoriasFicha } from "../receitas/dados";
import type { ProdutoCatalogo } from "./calculo";
import { TelaSimulador, type SimulacaoSalva } from "./tela-simulador";

export const metadata: Metadata = { title: "Simulador de promoções · foodlilly" };

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo />
    </Suspense>
  );
}

function Carregando() {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Skeleton className="h-96 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

async function Conteudo() {
  await connection(); // dados do negócio: sempre lidos na hora
  const negocioId = await obterNegocioAtualId();
  const [{ fichas, resultados, contexto }, categorias, [negocio], salvas] =
    await Promise.all([
      carregarTudo(negocioId),
      listarCategoriasFicha(negocioId, "produto"),
      db
        .select({ margemMeta: negocios.margemMeta, nome: negocios.nome })
        .from(negocios)
        .where(eq(negocios.id, negocioId))
        .limit(1),
      db
        .select()
        .from(simulacoes)
        .where(eq(simulacoes.negocioId, negocioId))
        .orderBy(desc(simulacoes.atualizadoEm)),
    ]);
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]));
  const p = contexto.parametros;

  // Custo de 1 unidade = custo de fabricação da ficha (com custos fixos e o modo da embalagem).
  const catalogo: ProdutoCatalogo[] = [];
  for (const f of fichas) {
    if (f.tipo !== "produto") continue;
    const r = resultados.get(f.id);
    if (!r) continue;
    const porcao = f.rendimento > 0 ? f.rendimento : 1;
    catalogo.push({
      id: f.id,
      nome: f.nome,
      categoria: nomeCategoria.get(f.categoriaId ?? "") ?? "Sem categoria",
      custo: r.preco?.fabricacao ?? r.custoPorcao * (1 + p.aliquotaFixa),
      // Embalagem fora do preço (venda no balcão) não entra no custo da ficha.
      embalagem:
        r.preco?.embalagemModo === "fora" ? 0 : r.custos.embalagem / porcao,
      margemEmbalagemRepassada:
        r.preco?.embalagemModo === "repassar"
          ? (f.margemEmbalagem ?? 0) / 100
          : null,
      preco: r.preco?.valido && r.preco.preco > 0 ? r.preco.preco : null,
    });
  }
  catalogo.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const lista: SimulacaoSalva[] = salvas.map((s) => ({
    id: s.id,
    nome: s.nome,
    itens: s.itens,
    preco: s.preco,
    imposto: s.imposto,
    taxaCredito: s.taxaCredito,
    atualizadoEm: s.atualizadoEm.toISOString(),
  }));

  return (
    <TelaSimulador
      catalogo={catalogo}
      taxasPadrao={{ imposto: p.imposto, taxaCredito: p.taxaCredito }}
      apps={p.apps}
      margemMeta={(negocio?.margemMeta ?? 30) / 100}
      negocio={negocio?.nome ?? ""}
      salvas={lista}
    />
  );
}
