"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LoaderCircle, LogOut, Settings, UserRound } from "lucide-react";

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

/** Usuário logado no canto do cabeçalho, com o menu de conta e o Sair. */
export function MenuUsuario({
  usuario,
}: {
  usuario: { nome: string; email: string; foto?: string | null };
}) {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);

  async function sair() {
    setSaindo(true);
    await authClient.signOut().catch(() => undefined);
    // Página inteira: zera o estado guardado pelo Next e as telas anteriores.
    window.location.replace("/admin/entrar");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2.5 rounded-full p-0.5 pr-2 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted"
        aria-label={`Conta de ${usuario.nome}`}
      >
        {usuario.foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto do R2 (ou da conta Google)
          <img
            src={usuario.foto}
            alt=""
            className="size-9 rounded-full object-cover ring-1 ring-border"
          />
        ) : (
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {iniciais(usuario.nome)}
          </span>
        )}
        <span className="hidden max-w-40 truncate text-sm font-medium sm:block">
          {usuario.nome.split(" ")[0]}
        </span>
        <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-2">
            <span className="block truncate text-sm font-semibold text-foreground">
              {usuario.nome}
            </span>
            <span className="block truncate text-xs font-normal">
              {usuario.email}
            </span>
            <span className="mt-1.5 inline-block rounded bg-highlight px-1.5 py-px text-[10px] font-semibold uppercase text-highlight-foreground">
              SuperAdmin
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2.5 px-2.5 py-2"
          onClick={() => router.push("/admin/perfil")}
        >
          <UserRound />
          Meu perfil
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2.5 px-2.5 py-2"
          onClick={() => router.push("/admin/configuracoes")}
        >
          <Settings />
          Pix e WhatsApp
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2.5 px-2.5 py-2"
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
