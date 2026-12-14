import { Suspense } from "react";

import { AppBreadcrumb } from "@/components/app-breadcrumb";
import { AppSidebar } from "@/components/app-sidebar";
import { SinoNotificacoes } from "@/components/cabecalho-app";
import { RodapeApp } from "@/components/rodape-app";
import {
  SeloAcesso,
  SidebarSessao,
  UsuarioCabecalho,
} from "@/components/sessao-app";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

// Área logada do cliente. A sessão é lida dentro dos <Suspense> (exigência do Cache Components);
// sem sessão, vai para /entrar (o proxy já redireciona antes, pelo cookie).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SidebarProvider>
      {/* Rotas dinâmicas (ex.: /ficha/[id]) só conhecem o endereço na hora do acesso:
          enquanto isso, o menu aparece sem item marcado. */}
      <Suspense fallback={<AppSidebar />}>
        <SidebarSessao />
      </Suspense>
      {/* @container: telas largas (ex.: Dashboard) usam 100cqw para ocupar a área toda */}
      <SidebarInset className="@container min-w-0">
        <header className="sticky top-0 z-10 flex h-18 items-center gap-3 bg-card/90 px-4 backdrop-blur md:px-6">
          <SidebarTrigger
            variant="outline"
            className="size-11 shrink-0 rounded-lg text-muted-foreground hover:text-foreground [&_svg]:size-5"
          />
          <Suspense fallback={<span className="flex-1" />}>
            <AppBreadcrumb />
          </Suspense>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <span className="hidden lg:inline-flex">
              <Suspense>
                <SeloAcesso />
              </Suspense>
            </span>
            <SinoNotificacoes />
            <Suspense fallback={<span className="size-11 rounded-full bg-muted" />}>
              <UsuarioCabecalho />
            </Suspense>
          </div>
        </header>
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 md:p-6">
          {children}
        </div>
        <RodapeApp />
      </SidebarInset>
    </SidebarProvider>
  );
}
