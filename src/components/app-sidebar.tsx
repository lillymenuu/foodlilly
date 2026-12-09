"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChefHat,
  ChevronRight,
  CreditCard,
  LoaderCircle,
  Lock,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { encontrarRota, navegacao, type Modulo } from "@/config/navegacao";
import { authClient } from "@/lib/auth-client";
import { iniciais } from "@/lib/texto";

/** Dados do usuário logado mostrados no rodapé do menu. */
export type UsuarioMenu = { nome: string; email: string; negocio: string };

const ativoNoMenu = "data-active:[&>svg:first-child]:text-sidebar-primary";

/** Menu com o item da página atual marcado (precisa de <Suspense> no layout). */
export function AppSidebarAtual({
  usuario,
  superAdmin,
}: {
  usuario?: UsuarioMenu;
  superAdmin?: boolean;
}) {
  return (
    <AppSidebar
      pathname={usePathname()}
      usuario={usuario}
      superAdmin={superAdmin}
    />
  );
}

/**
 * Sem `pathname` (versão provisória do <Suspense>, em rotas dinâmicas como
 * /ficha/[id]), mostra o menu sem item marcado.
 */
export function AppSidebar({
  pathname = "",
  usuario,
  superAdmin,
}: {
  pathname?: string;
  usuario?: UsuarioMenu;
  /** Mostra o atalho para o painel do SuperAdmin. */
  superAdmin?: boolean;
}) {
  const { setOpenMobile } = useSidebar();
  const rota = encontrarRota(pathname);

  // Só um módulo aberto por vez; ao navegar, abre o módulo da página atual.
  const [aberto, setAberto] = useState(rota?.modulo.href);
  const [ultimoPathname, setUltimoPathname] = useState(pathname);
  if (pathname !== ultimoPathname) {
    setUltimoPathname(pathname);
    setAberto(rota?.modulo.href);
  }

  const fecharNoCelular = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border">
        <Link
          href="/dashboard"
          onClick={fecharNoCelular}
          className="flex items-center gap-2 px-1"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <ChefHat className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-white group-data-[collapsible=icon]:hidden">
            foodlilly
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu className="gap-1">
            {navegacao.map((modulo) =>
              modulo.paginas ? (
                <ModuloComSubmenu
                  key={modulo.href}
                  modulo={modulo}
                  ativo={rota?.modulo.href === modulo.href}
                  paginaAtiva={rota?.pagina?.href}
                  aberto={aberto === modulo.href}
                  onAbrir={(abrir) =>
                    setAberto(abrir ? modulo.href : undefined)
                  }
                  onNavegar={fecharNoCelular}
                />
              ) : (
                <SidebarMenuItem key={modulo.href}>
                  <SidebarMenuButton
                    isActive={rota?.modulo.href === modulo.href}
                    tooltip={modulo.titulo}
                    render={
                      <Link href={modulo.href} onClick={fecharNoCelular} />
                    }
                    className={`h-10 ${ativoNoMenu}`}
                  >
                    <modulo.icone />
                    <span>{modulo.titulo}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ),
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          {superAdmin && (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Painel SuperAdmin"
                render={<Link href="/admin" onClick={fecharNoCelular} />}
                className="h-10 [&>svg:first-child]:text-sidebar-primary"
              >
                <ShieldCheck />
                <span>Painel SuperAdmin</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={pathname === "/assinatura"}
              tooltip="Assinatura"
              render={<Link href="/assinatura" onClick={fecharNoCelular} />}
              className={`h-10 ${ativoNoMenu}`}
            >
              <CreditCard />
              <span>Assinatura</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {usuario && (
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                isActive={pathname === "/perfil"}
                tooltip="Meu perfil"
                render={<Link href="/perfil" onClick={fecharNoCelular} />}
                className="pr-10"
              >
                <Avatar className="size-8">
                  <AvatarFallback className="bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">
                    {iniciais(usuario.nome)}
                  </AvatarFallback>
                </Avatar>
                <span className="grid flex-1 leading-tight">
                  <span className="truncate text-sm font-medium text-white">
                    {usuario.nome}
                  </span>
                  <span className="truncate text-xs text-sidebar-foreground/70">
                    {usuario.negocio}
                  </span>
                </span>
              </SidebarMenuButton>
              <BotaoSair />
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

function ModuloComSubmenu({
  modulo,
  ativo,
  paginaAtiva,
  aberto,
  onAbrir,
  onNavegar,
}: {
  modulo: Modulo;
  ativo: boolean;
  paginaAtiva?: string;
  aberto: boolean;
  onAbrir: (abrir: boolean) => void;
  onNavegar: () => void;
}) {
  const { isMobile, state } = useSidebar();
  const soIcones = state === "collapsed" && !isMobile;

  return (
    <SidebarMenuItem>
      <Collapsible open={aberto} onOpenChange={onAbrir}>
        <SidebarMenuButton
          isActive={ativo && !paginaAtiva}
          tooltip={modulo.titulo}
          render={
            <Link
              href={modulo.href}
              onClick={() => {
                // Abre o submenu e mostra a página do módulo. No celular a
                // gaveta continua aberta para a pessoa escolher a subpágina.
                if (aberto && ativo) onAbrir(false);
                else onAbrir(true);
                if (soIcones) onNavegar();
              }}
            />
          }
          className={`h-10 ${ativoNoMenu} ${ativo ? "[&>svg:first-child]:text-sidebar-primary" : ""}`}
        >
          <modulo.icone />
          <span>{modulo.titulo}</span>
          {modulo.selo && (
            <span className="rounded bg-sidebar-primary px-1.5 py-px text-[10px] font-semibold uppercase text-sidebar-primary-foreground">
              {modulo.selo}
            </span>
          )}
          <ChevronRight
            className={`ml-auto transition-transform duration-200 ${aberto ? "rotate-90" : ""}`}
          />
        </SidebarMenuButton>

        <CollapsibleContent>
          <SidebarMenuSub className="my-1">
            {modulo.paginas?.map((pagina) => (
              <SidebarMenuSubItem key={pagina.href}>
                {pagina.bloqueado ? (
                  <span
                    aria-disabled="true"
                    title="Em breve"
                    className="flex h-8 items-center gap-2 px-2 text-sm text-sidebar-foreground/40 group-data-[collapsible=icon]:hidden [&>svg]:size-4"
                  >
                    <Lock />
                    <span className="truncate">{pagina.titulo}</span>
                  </span>
                ) : (
                  <SidebarMenuSubButton
                    isActive={paginaAtiva === pagina.href}
                    render={<Link href={pagina.href} onClick={onNavegar} />}
                    className="h-8 data-active:font-medium data-active:[&>svg]:text-sidebar-primary"
                  >
                    <pagina.icone />
                    <span>{pagina.titulo}</span>
                  </SidebarMenuSubButton>
                )}
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  );
}

function BotaoSair() {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  return (
    <SidebarMenuAction
      className="top-3! size-6"
      aria-label="Sair"
      title="Sair"
      disabled={saindo}
      onClick={async () => {
        setSaindo(true);
        await authClient.signOut();
        router.replace("/entrar");
        router.refresh();
      }}
    >
      {saindo ? <LoaderCircle className="animate-spin" /> : <LogOut />}
    </SidebarMenuAction>
  );
}
