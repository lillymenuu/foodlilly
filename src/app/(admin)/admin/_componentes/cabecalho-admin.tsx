"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { itemAdminAtual } from "./menu-admin";

/** Título da página atual no cabeçalho. */
export function TituloAdmin() {
  const item = itemAdminAtual(usePathname());
  return (
    <span className="min-w-0 flex-1 truncate font-semibold">
      {item?.titulo ?? "Painel"}
    </span>
  );
}

/** Busca rápida de clientes (abre a lista já filtrada). */
export function BuscaAdmin() {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  return (
    <form
      role="search"
      className="relative hidden w-72 md:block"
      onSubmit={(e) => {
        e.preventDefault();
        const t = texto.trim();
        router.push(
          t ? `/admin/clientes?busca=${encodeURIComponent(t)}` : "/admin/clientes",
        );
      }}
    >
      <label htmlFor="busca-admin" className="sr-only">
        Buscar cliente
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id="busca-admin"
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar cliente por nome, e-mail ou telefone"
        className="h-10 w-full rounded-lg bg-background pr-3 pl-9 text-sm ring-1 ring-foreground/10 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
    </form>
  );
}
