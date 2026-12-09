import { Suspense } from "react";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { FormConfiguracoes } from "./form-configuracoes";

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  await exigirSuperAdmin();
  const c = await obterConfiguracoes();
  return (
    <FormConfiguracoes
      inicial={{
        pixTipo: c.pixTipo,
        pixChave: c.pixChave ?? "",
        pixRecebedor: c.pixRecebedor ?? "",
        whatsapp: c.whatsapp ?? "",
      }}
    />
  );
}
