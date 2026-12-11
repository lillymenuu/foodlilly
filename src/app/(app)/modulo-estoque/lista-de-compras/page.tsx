import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { CarregandoEstoqueFichas } from "../_comum/carregando";
import { carregarListaCompras } from "./dados";
import { TelaListaCompras } from "./tela-lista";

export const metadata: Metadata = { title: "Lista de compras · foodlilly" };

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
  const dados = await carregarListaCompras(negocioId);
  return <TelaListaCompras {...dados} />;
}
