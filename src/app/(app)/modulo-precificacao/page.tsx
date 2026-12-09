import type { Metadata } from "next";

import { LarguraTotal } from "@/components/largura-total";
import { ModuloHub } from "@/components/modulo-hub";

export const metadata: Metadata = { title: "Precificar · foodlilly" };

export default function Page() {
  return (
    <LarguraTotal>
      <ModuloHub href="/modulo-precificacao" />
    </LarguraTotal>
  );
}
