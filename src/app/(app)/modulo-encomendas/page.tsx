import type { Metadata } from "next";

import { ModuloHub } from "@/components/modulo-hub";

export const metadata: Metadata = { title: "Encomendas · foodlilly" };

export default function Page() {
  return <ModuloHub href="/modulo-encomendas" />;
}
