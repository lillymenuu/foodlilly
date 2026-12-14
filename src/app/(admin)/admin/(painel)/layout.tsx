import { Suspense } from "react";
import type { Metadata } from "next";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { RodapeApp } from "@/components/rodape-app";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { TituloAdmin } from "@/app/(admin)/admin/_componentes/cabecalho-admin";
import { AvisosAdmin } from "@/app/(admin)/admin/_componentes/avisos-admin";
import {
  MenuAdmin,
  MenuAdminAtual,
} from "@/app/(admin)/admin/_componentes/menu-admin";
import { fotoDoUsuario } from "@/lib/r2";
import { MenuUsuario } from "@/app/(admin)/admin/_componentes/menu-usuario";
import { carregarClientes } from "@/app/(admin)/admin/dados";
import { avisosAdmin } from "@/app/(admin)/admin/indicadores";

export const metadata: Metadata = {
  title: "Painel SuperAdmin · foodlilly",
  robots: { index: false, follow: false },
};

/**
 * Painel do SuperAdmin (dono do sistema), isolado da área do cliente: login
 * próprio em /admin/entrar e nenhum link entre os dois. Cada página e ação
 * também chama `exigirSuperAdmin()`: o layout sozinho não protege os dados.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <SidebarProvider>
      <Suspense fallback={<MenuAdmin />}>
        <MenuAdminAtual />
      </Suspense>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 bg-card/90 px-4 backdrop-blur md:px-6">
          <SidebarTrigger className="-ml-1" />
          <span className="h-5 w-px bg-border" aria-hidden />
          <Suspense fallback={<span className="flex-1" />}>
            <TituloAdmin />
          </Suspense>
          <Suspense fallback={<AcoesCarregando />}>
            <AcoesCabecalho />
          </Suspense>
        </header>
        <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-6">
          {children}
        </div>
        <RodapeApp />
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Sino de avisos e menu do usuário (canto direito do cabeçalho, como no TailAdmin). */
async function AcoesCabecalho() {
  const usuario = await exigirSuperAdmin();
  const { clientes } = await carregarClientes();
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <AvisosAdmin avisos={avisosAdmin(clientes)} />
      <MenuUsuario
        usuario={{
          nome: usuario.name,
          email: usuario.email,
          foto: fotoDoUsuario(usuario.image),
        }}
      />
    </div>
  );
}

function AcoesCarregando() {
  return (
    <div className="flex items-center gap-2 sm:gap-3" aria-hidden>
      <span className="size-10 animate-pulse rounded-full bg-muted" />
      <span className="size-10 animate-pulse rounded-full bg-muted sm:w-28" />
    </div>
  );
}
