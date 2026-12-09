import { Suspense } from "react";
import type { Metadata } from "next";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { exigirSuperAdmin } from "@/lib/superadmin";

import { BuscaAdmin, TituloAdmin } from "@/app/(admin)/admin/_componentes/cabecalho-admin";
import { MenuAdmin, MenuAdminAtual } from "@/app/(admin)/admin/_componentes/menu-admin";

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
        <MenuSessao />
      </Suspense>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur md:px-6">
          <SidebarTrigger className="-ml-1" />
          <span className="h-5 w-px bg-border" aria-hidden />
          <Suspense fallback={<span className="flex-1" />}>
            <TituloAdmin />
          </Suspense>
          <BuscaAdmin />
        </header>
        <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function MenuSessao() {
  const usuario = await exigirSuperAdmin();
  return <MenuAdminAtual usuario={{ nome: usuario.name, email: usuario.email }} />;
}
