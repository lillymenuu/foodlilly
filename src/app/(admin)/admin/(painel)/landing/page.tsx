import { Suspense } from "react";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { mesclarLanding } from "@/config/landing";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { FormLanding } from "./form-landing";

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-[32rem] rounded-2xl" />
        </>
      }
    >
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  await exigirSuperAdmin();
  // Lido direto do banco (sem o cache da página inicial).
  const c = await obterConfiguracoes();
  return (
    <FormLanding
      inicial={mesclarLanding(c.landing)}
      personalizada={c.landing != null}
    />
  );
}
