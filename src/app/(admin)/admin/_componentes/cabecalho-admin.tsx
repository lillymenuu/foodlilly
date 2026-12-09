"use client";

import { usePathname } from "next/navigation";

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
