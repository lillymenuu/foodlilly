"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ChefHat,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { authClient } from "@/lib/auth-client";
import { iniciais } from "@/lib/texto";

type Item = { href: string; titulo: string; icone: LucideIcon };

/** Navegação do painel do SuperAdmin (menu lateral e título do cabeçalho). */
export const NAVEGACAO_ADMIN: { grupo: string; itens: Item[] }[] = [
  {
    grupo: "Painel",
    itens: [
      { href: "/admin", titulo: "Visão geral", icone: LayoutDashboard },
      { href: "/admin/clientes", titulo: "Clientes", icone: Users },
      { href: "/admin/pagamentos", titulo: "Pagamentos", icone: Wallet },
    ],
  },
  {
    grupo: "Sistema",
    itens: [
      {
        href: "/admin/configuracoes",
        titulo: "Pix e WhatsApp",
        icone: Settings,
      },
    ],
  },
];

export const itemAdminAtual = (pathname: string) =>
  NAVEGACAO_ADMIN.flatMap((g) => g.itens)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

const ativoNoMenu = "data-active:[&>svg:first-child]:text-sidebar-primary";

export function MenuAdminAtual({
  usuario,
}: {
  usuario: { nome: string; email: string };
}) {
  return <MenuAdmin pathname={usePathname()} usuario={usuario} />;
}

export function MenuAdmin({
  pathname = "",
  usuario,
}: {
  pathname?: string;
  usuario?: { nome: string; email: string };
}) {
  const { setOpenMobile } = useSidebar();
  const atual = itemAdminAtual(pathname);
  const fechar = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border">
        <Link href="/admin" onClick={fechar} className="flex items-center gap-2 px-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <ChefHat className="size-5" />
          </span>
          <span className="flex items-baseline gap-1.5 group-data-[collapsible=icon]:hidden">
            <span className="text-lg font-semibold tracking-tight text-white">
              foodlilly
            </span>
            <span className="rounded bg-sidebar-primary px-1.5 py-px text-[10px] font-semibold uppercase text-sidebar-primary-foreground">
              Admin
            </span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {NAVEGACAO_ADMIN.map((g) => (
          <SidebarGroup key={g.grupo}>
            <SidebarGroupLabel className="text-sidebar-foreground/50 uppercase tracking-wider">
              {g.grupo}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1">
              {g.itens.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={atual?.href === item.href}
                    tooltip={item.titulo}
                    render={<Link href={item.href} onClick={fechar} />}
                    className={`h-10 ${ativoNoMenu}`}
                  >
                    <item.icone />
                    <span>{item.titulo}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Voltar ao sistema"
              render={<Link href="/dashboard" onClick={fechar} />}
              className="h-10"
            >
              <ArrowLeftRight />
              <span>Voltar ao sistema</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {usuario && (
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" tooltip={usuario.nome} className="pr-10">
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
                    SuperAdmin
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
