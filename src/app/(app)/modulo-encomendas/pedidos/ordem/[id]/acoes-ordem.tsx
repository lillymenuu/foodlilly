"use client";

import { useState, useTransition } from "react";
import { Ban, Check, LoaderCircle, PackageCheck, Printer } from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";

import { marcarEntregue, mudarProducao } from "../../../_comum/actions";
import { ModalOrdemProducao, OrdemProducao } from "../../../_comum/ordem-producao";
import { ETAPAS_PRODUCAO, PRODUCAO, type Encomenda } from "../../../_comum/tipos";

/** Ordem aberta pelo QR (celular da cozinha): avança a produção e marca a entrega. */
export function AcoesOrdem({ encomenda: e }: { encomenda: Encomenda }) {
  const [pendente, iniciar] = useTransition();
  const [imprimir, setImprimir] = useState(false);
  const atual = ETAPAS_PRODUCAO.indexOf(e.producao);

  function executar(acao: () => Promise<{ ok: boolean; mensagem?: string }>, sucesso: string) {
    iniciar(async () => {
      const r = await acao();
      if (r.ok) notificar.sucesso(sucesso, `Encomenda #${e.numero}`);
      else notificar.erro("Não foi possível concluir", r.mensagem ?? "");
    });
  }

  return (
    <>
      {e.canceladaEm ? (
        <p className="flex items-center gap-2 rounded-2xl bg-destructive/8 p-4 text-sm font-medium text-destructive ring-1 ring-destructive/20">
          <Ban className="size-4" />
          Encomenda cancelada.
        </p>
      ) : (
        <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-sm font-semibold">Produção</p>
          <ol className="grid grid-cols-3 gap-2">
            {ETAPAS_PRODUCAO.map((p, i) => {
              const feito = i <= atual;
              return (
                <li key={p}>
                  <button
                    type="button"
                    disabled={pendente || p === e.producao || !!e.entregueEm}
                    onClick={() => executar(() => mudarProducao(e.id, p), `Produção: ${PRODUCAO[p].rotulo}`)}
                    className={cn(
                      "flex w-full flex-col items-center gap-1 rounded-xl px-2 py-3 text-sm font-medium ring-1 transition-colors disabled:cursor-default",
                      feito ? "bg-primary-soft text-primary ring-primary/30" : "ring-foreground/10 hover:bg-muted",
                    )}
                  >
                    <span className={cn("flex size-7 items-center justify-center rounded-full text-xs", feito ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                      {feito ? <Check className="size-4" /> : i + 1}
                    </span>
                    {PRODUCAO[p].rotulo}
                  </button>
                </li>
              );
            })}
          </ol>
          {e.entregueEm ? (
            <p className="flex items-center gap-2 rounded-xl bg-success/8 px-3 py-2 text-sm font-medium text-success">
              <PackageCheck className="size-4" />
              Entregue
            </p>
          ) : (
            <Button size="lg" className="h-11" disabled={pendente} onClick={() => executar(() => marcarEntregue(e.id, true), "Marcada como entregue")}>
              {pendente ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <PackageCheck data-icon="inline-start" />}
              Marcar como entregue
            </Button>
          )}
        </section>
      )}

      <div className="overflow-hidden rounded-2xl ring-1 ring-foreground/10">
        <OrdemProducao e={e} formato="a4" />
      </div>

      <Button variant="outline" size="lg" className="h-11 bg-card" onClick={() => setImprimir(true)}>
        <Printer data-icon="inline-start" />
        Imprimir ordem
      </Button>
      {imprimir && <ModalOrdemProducao encomenda={e} onFechar={() => setImprimir(false)} />}
    </>
  );
}
