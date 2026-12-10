import { Suspense } from "react";

import { CarregandoFicha } from "@/app/(app)/modulo-precificacao/receitas/carregando-ficha";
import { ConteudoFicha } from "@/app/(app)/modulo-precificacao/receitas/conteudo-editor";
import { ModalRota } from "@/app/(app)/modulo-precificacao/receitas/modal-rota";

/** "Ver receita" no Estoque de preparações: a ficha técnica abre em modal por cima do estoque. */
export default function Page({
  params,
}: PageProps<"/modulo-precificacao/receitas/ficha/[id]">) {
  return (
    <Suspense fallback={null}>
      <ModalRota titulo="Ficha técnica">
        <Suspense fallback={<CarregandoFicha />}>
          <ConteudoFicha params={params} />
        </Suspense>
      </ModalRota>
    </Suspense>
  );
}
