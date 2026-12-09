"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  UserPlus,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { AvisoAdmin } from "../indicadores";

const CHAVE = "foodlilly:admin-avisos-vistos-em";
const EVENTO = "admin-avisos-vistos";

const ICONES: Record<
  AvisoAdmin["tipo"],
  { icone: LucideIcon; classe: string }
> = {
  novo: { icone: UserPlus, classe: "bg-primary-soft text-primary" },
  teste: {
    icone: CalendarClock,
    classe: "bg-highlight-soft text-highlight-foreground",
  },
  vencido: { icone: UserX, classe: "bg-destructive/10 text-destructive" },
};

function assinar(aviso: () => void) {
  window.addEventListener("storage", aviso);
  window.addEventListener(EVENTO, aviso);
  return () => {
    window.removeEventListener("storage", aviso);
    window.removeEventListener(EVENTO, aviso);
  };
}

/** Quando o SuperAdmin abriu os avisos pela última vez (lembrado no navegador). */
function useVistoEm() {
  return useSyncExternalStore(
    assinar,
    () => localStorage.getItem(CHAVE) ?? "",
    () => null,
  );
}

/** Sino do cabeçalho com os avisos do painel (novos cadastros, testes acabando, vencidos). */
export function AvisosAdmin({ avisos }: { avisos: AvisoAdmin[] }) {
  const router = useRouter();
  const vistoEm = useVistoEm();
  // Ao abrir, guarda o "visto" anterior para destacar o que era novo enquanto a lista está aberta.
  const [vistoAoAbrir, setVistoAoAbrir] = useState<string | null>(null);

  const naoVistos =
    vistoEm === null ? 0 : avisos.filter((a) => a.quando > vistoEm).length;

  return (
    <DropdownMenu
      onOpenChange={(aberto) => {
        if (!aberto) return;
        setVistoAoAbrir(vistoEm ?? "");
        localStorage.setItem(CHAVE, new Date().toISOString());
        window.dispatchEvent(new Event(EVENTO));
      }}
    >
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative size-10 rounded-full"
            aria-label={naoVistos ? `Avisos: ${naoVistos} novo(s)` : "Avisos"}
            title="Avisos"
          />
        }
      >
        <Bell className="size-4.5" />
        {naoVistos > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-highlight px-1 text-[10px] font-bold text-highlight-foreground ring-2 ring-card">
            {naoVistos > 9 ? "9+" : naoVistos}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[min(22rem,calc(100vw-2rem))] p-0"
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-semibold">Avisos</p>
          <span className="text-xs text-muted-foreground">
            {avisos.length ? `${avisos.length} no momento` : ""}
          </span>
        </div>
        {avisos.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <Bell className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Nenhum aviso agora.</p>
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto p-1.5">
            {avisos.map((a) => {
              const { icone: Icone, classe } = ICONES[a.tipo];
              const novo = vistoAoAbrir !== null && a.quando > vistoAoAbrir;
              return (
                <DropdownMenuItem
                  key={a.id}
                  onClick={() => router.push(a.href)}
                  className="items-start gap-3 rounded-lg px-2.5 py-2.5"
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                      classe,
                    )}
                  >
                    <Icone className="size-4" />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate text-sm font-medium">
                      {a.titulo}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {a.descricao}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {a.tempo}
                    </span>
                  </span>
                  {novo && (
                    <span
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-highlight"
                      aria-label="Novo"
                    />
                  )}
                </DropdownMenuItem>
              );
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
