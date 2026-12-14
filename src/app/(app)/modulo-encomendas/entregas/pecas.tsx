"use client";

import { cn } from "cn";

import { SelectNativo } from "@/components/cadastro/select-nativo";
import { CampoData } from "@/components/campo-data";

import type { Entregador } from "../_comum/entregas";

export function Selo({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", className)}>{children}</span>;
}

/** Filtros De / Até / Entregador (abas Entregas e Acerto). */
export function FiltrosPeriodo({
  de,
  ate,
  entregador,
  entregadores,
  semEntregador,
  onDe,
  onAte,
  onEntregador,
}: {
  de: string;
  ate: string;
  entregador: string;
  entregadores: Entregador[];
  /** Mostra a opção "Sem entregador". */
  semEntregador?: boolean;
  onDe: (v: string) => void;
  onAte: (v: string) => void;
  onEntregador: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-[repeat(2,minmax(0,11rem))_minmax(0,16rem)]">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">De</span>
        <CampoData aria-label="De" value={de} onChange={(e) => e.target.value && onDe(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">Até</span>
        <CampoData aria-label="Até" value={ate} onChange={(e) => e.target.value && onAte(e.target.value)} />
      </label>
      <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
        <span className="text-xs font-medium text-muted-foreground">Entregador</span>
        <SelectNativo aria-label="Entregador" value={entregador} onChange={(e) => onEntregador(e.target.value)}>
          <option value="">Todos</option>
          {semEntregador && <option value="sem">Sem entregador</option>}
          {entregadores.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
              {e.ativo ? "" : " (inativo)"}
            </option>
          ))}
        </SelectNativo>
      </div>
    </div>
  );
}

/** Período em ordem (o usuário pode inverter De e Até). */
export const ordenar = (a: string, b: string): [string, string] => (a <= b ? [a, b] : [b, a]);
