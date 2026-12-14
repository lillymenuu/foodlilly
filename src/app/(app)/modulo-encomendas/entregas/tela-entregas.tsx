"use client";

import { useLayoutEffect, useState } from "react";
import { Bike, HandCoins, MapPinned, Settings2, Truck, Users } from "lucide-react";
import { cn } from "cn";

import type { DadosEntregas } from "./dados";
import { AbaAcerto } from "./aba-acerto";
import { AbaEntregadores } from "./aba-entregadores";
import { AbaEntregas } from "./aba-entregas";
import { AbaTaxas } from "./aba-taxas";

type Aba = "entregas" | "acerto" | "entregadores" | "taxas";
const ABAS: { id: Aba; rotulo: string; icone: typeof Truck }[] = [
  { id: "entregas", rotulo: "Entregas", icone: Truck },
  { id: "acerto", rotulo: "Acerto", icone: HandCoins },
  { id: "entregadores", rotulo: "Entregadores", icone: Users },
  { id: "taxas", rotulo: "Taxas e bairros", icone: Settings2 },
];

export function TelaEntregas(d: DadosEntregas) {
  const [aba, setAba] = useState<Aba>("entregas");
  // A página fica escondida ao navegar (não desmonta): volta para a primeira aba.
  useLayoutEffect(() => () => setAba("entregas"), []);

  return (
    <>
      <section className="relative flex flex-col gap-5 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-strong p-5 text-primary-foreground sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-highlight/10" />
        <div className="relative flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            {aba === "entregas" ? <MapPinned className="size-6" /> : <Bike className="size-6" />}
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Entregas</h1>
            <p className="mt-0.5 text-sm text-primary-foreground/85">Rotas, comprovantes, entregadores e o acerto de cada um.</p>
          </div>
        </div>
        <div role="tablist" aria-label="Seções" className="relative grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-1 sm:inline-flex sm:self-start">
          {ABAS.map(({ id, rotulo, icone: Icone }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aba === id}
              onClick={() => setAba(id)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
                aba === id ? "bg-card text-foreground shadow-xs" : "text-primary-foreground/85 hover:bg-white/10",
              )}
            >
              <Icone className="size-4" />
              {rotulo}
            </button>
          ))}
        </div>
      </section>

      {aba === "entregas" && <AbaEntregas {...d} />}
      {aba === "acerto" && <AbaAcerto {...d} />}
      {aba === "entregadores" && <AbaEntregadores entregadores={d.entrega.entregadores} encomendas={d.encomendas} />}
      {aba === "taxas" && <AbaTaxas ctx={d.entrega} bairrosClientes={d.bairrosClientes} />}
    </>
  );
}
