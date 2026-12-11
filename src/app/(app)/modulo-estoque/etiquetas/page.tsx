import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { obterNegocioAtualId, obterUsuarioAtual } from "@/lib/negocio-atual";

import { CarregandoEstoqueFichas } from "../_comum/carregando";
import { carregarEtiquetas } from "./dados";
import { TelaEtiquetas } from "./tela-etiquetas";

export const metadata: Metadata = { title: "Etiquetas · foodlilly" };

export default function Page() {
  return (
    <Suspense fallback={<CarregandoEstoqueFichas />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection(); // dados do negócio: sempre lidos na hora
  const [negocioId, usuario] = await Promise.all([obterNegocioAtualId(), obterUsuarioAtual()]);
  const dados = await carregarEtiquetas(negocioId, usuario.name);
  return <TelaEtiquetas {...dados} />;
}
