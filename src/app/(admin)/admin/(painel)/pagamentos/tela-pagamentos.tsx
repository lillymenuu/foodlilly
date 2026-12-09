"use client";

import { useMemo, useState, useTransition } from "react";
import { Trash, Wallet } from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { planoPorChave } from "@/config/planos";
import { formatarMoeda } from "@/lib/numero-br";

import { excluirPagamento } from "@/app/(admin)/admin/actions";
import { dataCurta, diaParaTexto, type PagamentoAdmin } from "@/app/(admin)/admin/tipos";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeMes = (m: string) => `${MESES[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`;

export function TelaPagamentos({ pagamentos }: { pagamentos: PagamentoAdmin[] }) {
  const meses = useMemo(
    () => [...new Set(pagamentos.map((p) => p.pagoEm.slice(0, 7)))],
    [pagamentos],
  );
  const mesAtual = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const [mes, setMes] = useState<string>("todos");
  const lista = mes === "todos" ? pagamentos : pagamentos.filter((p) => p.pagoEm.startsWith(mes));
  const total = lista.reduce((s, p) => s + p.valor, 0);
  const totalMes = pagamentos.filter((p) => p.pagoEm.startsWith(mesAtual)).reduce((s, p) => s + p.valor, 0);
  const [, iniciar] = useTransition();

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <Wallet className="size-6" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Pagamentos</h1>
            <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/75">
              Pix recebidos e registrados na liberação do acesso. Para registrar um novo, use Clientes → ⋮ → Registrar pagamento.
            </p>
          </div>
        </div>
        <ul className="flex flex-wrap gap-2 text-xs font-medium">
          <li className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
            Este mês: <strong className="tabular-nums">{formatarMoeda(totalMes)}</strong>
          </li>
          <li className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
            {pagamentos.length === 1 ? "1 pagamento" : `${pagamentos.length} pagamentos`} no total
          </li>
        </ul>
        {meses.length > 0 && (
          <div role="radiogroup" aria-label="Filtrar por mês" className="-mb-1 flex gap-2 overflow-x-auto pb-1">
            {["todos", ...meses].map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mes === m}
                onClick={() => setMes(m)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors first-letter:uppercase focus-visible:ring-2 focus-visible:ring-highlight focus-visible:outline-none",
                  mes === m ? "bg-highlight text-highlight-foreground ring-highlight" : "bg-white/10 ring-white/15 hover:bg-white/20",
                )}
              >
                {m === "todos" ? "Todos" : nomeMes(m)}
              </button>
            ))}
          </div>
        )}
      </section>

      {lista.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
          <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
            <Wallet className="size-6" />
          </span>
          <p className="font-medium">Nenhum pagamento registrado ainda.</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Quando um cliente mandar o comprovante do Pix, registre o pagamento na lista de Clientes para liberar o acesso.
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
          <div className="flex items-center justify-between border-b px-5 py-3 text-sm sm:px-6">
            <span className="text-muted-foreground">
              {lista.length === 1 ? "1 pagamento" : `${lista.length} pagamentos`}
            </span>
            <span>
              Total: <strong className="tabular-nums">{formatarMoeda(total)}</strong>
            </span>
          </div>
          <ul className="divide-y">
            {lista.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.cliente}</p>
                  <p className="text-xs text-muted-foreground">
                    Pago em {diaParaTexto(p.pagoEm)} · {planoPorChave(p.plano).nome} · {p.meses}{" "}
                    {p.meses === 1 ? "mês" : "meses"} · libera até {dataCurta(p.acessoAte)}
                    {p.observacao && ` · ${p.observacao}`}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">{formatarMoeda(p.valor)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Excluir pagamento de ${p.cliente}`}
                  title="Excluir (registrado por engano)"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() =>
                    notificar.confirmar({
                      id: `excluir-pagamento-${p.id}`,
                      mensagem: `Excluir o pagamento de ${formatarMoeda(p.valor)}?`,
                      descricao: `O vencimento de ${p.cliente} volta para o do pagamento anterior (ou nenhum).`,
                      confirmar: "Excluir",
                      aoConfirmar: () =>
                        iniciar(async () => {
                          const r = await excluirPagamento(p.id);
                          if (r.ok) notificar.sucesso("Pagamento excluído", r.mensagem);
                          else notificar.erro("Não foi possível excluir", r.mensagem);
                        }),
                    })
                  }
                >
                  <Trash />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
