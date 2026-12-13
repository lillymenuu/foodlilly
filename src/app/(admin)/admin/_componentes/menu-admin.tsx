"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  LayoutDashboard,
  PanelsTopLeft,
  Settings,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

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
      { href: "/admin/landing", titulo: "Página inicial", icone: PanelsTopLeft },
      { href: "/admin/perfil", titulo: "Meu perfil", icone: UserRound },
    ],
  },
];

export const itemAdminAtual = (pathname: string) =>
  NAVEGACAO_ADMIN.flatMap((g) => g.itens)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

// Como no TailAdmin: cinza ao passar o mouse, marinho suave no item ativo.
const itemMenu =
  "h-10 font-medium hover:bg-muted hover:text-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:hover:bg-sidebar-accent";

export function MenuAdminAtual() {
  return <MenuAdmin pathname={usePathname()} />;
}

export function MenuAdmin({ pathname = "" }: { pathname?: string }) {
  const { setOpenMobile } = useSidebar();
  const atual = itemAdminAtual(pathname);
  const fechar = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center">
        <Link
          href="/admin"
          onClick={fechar}
          className="flex items-center gap-3 px-1.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <ChefHat className="size-6" />
          </span>
          <span className="flex items-baseline gap-1.5 group-data-[collapsible=icon]:hidden">
            <span className="text-2xl font-bold tracking-wide text-foreground">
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
            <SidebarGroupLabel className="text-xs text-sidebar-foreground/70 uppercase tracking-wider">
              {g.grupo}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1">
              {g.itens.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={atual?.href === item.href}
                    tooltip={item.titulo}
                    render={<Link href={item.href} onClick={fechar} />}
                    className={itemMenu}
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
    </Sidebar>
  );
}
