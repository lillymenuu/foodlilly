import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { CarregandoEstoqueFichas } from "../_comum/carregando";
import { carregarEstoqueFichas } from "../_comum/dados-fichas";
import { TelaEstoqueFichas } from "../_comum/tela-fichas";

export const metadata: Metadata = { title: "Estoque de preparações · foodlilly" };

export default function Page() {
  return (
    <Suspense fallback={<CarregandoEstoqueFichas />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection(); // dados do negócio: sempre lidos na hora
  const negocioId = await obterNegocioAtualId();
  const dados = await carregarEstoqueFichas(negocioId, "preparacao");
  return <TelaEstoqueFichas alvo="preparacao" {...dados} />;
}
