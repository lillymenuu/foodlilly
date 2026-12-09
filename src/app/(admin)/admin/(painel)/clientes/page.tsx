import { Suspense } from "react";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { carregarClientes } from "@/app/(admin)/admin/dados";
import { TelaClientes } from "./tela-clientes";

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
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
  const { clientes, pagamentos } = await carregarClientes();
  return <TelaClientes clientes={clientes} pagamentos={pagamentos} />;
}
