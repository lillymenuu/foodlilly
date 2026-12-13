"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  CircleHelp,
  CreditCard,
  LoaderCircle,
  LogOut,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import { iniciais } from "@/lib/texto";

/** Botões redondos com borda do cabeçalho (sino), no estilo TailAdmin. */
const BOTAO_REDONDO = "relative size-11 rounded-full text-muted-foreground hover:text-foreground";

/**
 * Sino do cabeçalho. Por enquanto sem conteúdo: vai mostrar as novidades
 * publicadas pelo SuperAdmin.
 */
export function SinoNotificacoes() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className={BOTAO_REDONDO}
            aria-label="Notificações"
            title="Notificações"
          />
        }
      >
        <Bell className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl p-0"
      >
        <div className="border-b px-4 py-3">
          <p className="font-semibold">Notificações</p>
        </div>
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Bell className="size-5 text-muted-foreground" />
          </span>
          <p className="text-sm font-medium">Nenhuma notificação por enquanto</p>
          <p className="text-xs text-muted-foreground">
            As novidades do foodlilly vão aparecer aqui.
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const ITEM = "gap-3 rounded-lg px-3 py-2.5 font-medium text-foreground/80 [&_svg:not([class*='size-'])]:size-5 [&_svg]:text-muted-foreground";

/** Usuário logado no canto do cabeçalho: perfil, assinatura, suporte e Sair. */
export function MenuUsuarioApp({
  usuario,
  whatsapp,
}: {
  usuario: { nome: string; email: string; foto?: string | null };
  /** WhatsApp do suporte (só dígitos, com DDI); sem ele, o item não aparece. */
  whatsapp: string | null;
}) {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  const primeiro = usuario.nome.trim().split(/\s+/)[0];

  async function sair() {
    setSaindo(true);
    await authClient.signOut().catch(() => undefined);
    // Página inteira: zera o estado guardado pelo Next e as telas do usuário anterior.
    window.location.replace("/entrar");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="group flex items-center gap-3 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Conta de ${usuario.nome}`}
      >
        {usuario.foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto do R2 (ou da conta Google)
          <img
            src={usuario.foto}
            alt=""
            className="size-11 shrink-0 rounded-full object-cover ring-1 ring-foreground/10"
          />
        ) : (
          <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
            {iniciais(usuario.nome)}
          </span>
        )}
        <span className="hidden max-w-36 truncate text-sm font-medium sm:block">
          {primeiro}
        </span>
        <ChevronDown className="hidden size-4.5 text-muted-foreground transition-transform duration-200 group-data-popup-open:rotate-180 sm:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={12}
        className="w-64 rounded-2xl p-3"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-1 pt-0.5 pb-3">
            <span className="block truncate text-sm font-semibold text-foreground">
              {usuario.nome}
            </span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {usuario.email}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="-mx-3 my-0" />
        <DropdownMenuGroup className="py-2">
          <DropdownMenuItem className={ITEM} onClick={() => router.push("/perfil")}>
            <UserRound />
            Meu perfil
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM} onClick={() => router.push("/assinatura")}>
            <CreditCard />
            Assinatura
          </DropdownMenuItem>
          {whatsapp && (
            <DropdownMenuItem
              className={ITEM}
              render={
                <a
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Olá! Preciso de ajuda com o foodlilly. E-mail da conta: ${usuario.email}`)}`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              <CircleHelp />
              Suporte
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="-mx-3 my-0" />
        <DropdownMenuItem
          variant="destructive"
          className="mt-2 gap-3 rounded-lg px-3 py-2.5 font-medium [&_svg:not([class*='size-'])]:size-5"
          disabled={saindo}
          closeOnClick={false}
          onClick={sair}
        >
          {saindo ? <LoaderCircle className="animate-spin" /> : <LogOut />}
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
