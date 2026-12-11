import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { CarregandoEstoqueFichas } from "../_comum/carregando";
import { carregarControle } from "./dados";
import { TelaControle } from "./tela-controle";

export const metadata: Metadata = { title: "Controle de estoque · foodlilly" };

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
  const itens = await carregarControle(negocioId);
  return <TelaControle itens={itens} />;
}
