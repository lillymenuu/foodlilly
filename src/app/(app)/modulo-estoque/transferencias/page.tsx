import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { obterNegocioAtualId } from "@/lib/negocio-atual";

import { CarregandoEstoqueFichas } from "../_comum/carregando";
import { carregarTransferencias } from "./dados";
import { TelaTransferencias } from "./tela-transferencias";

export const metadata: Metadata = { title: "Transferências · foodlilly" };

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
  const dados = await carregarTransferencias(negocioId);
  return <TelaTransferencias {...dados} />;
}
