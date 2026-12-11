"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { cn } from "cn";

import { CampoData } from "@/components/campo-data";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Abas } from "@/components/graficos-base";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";

import type { ContaOpcao } from "../gastos-recebimentos/tipos";

/**
 * Filtros comuns das telas de análise do Financeiro (DRE, Gráficos e relatórios):
 * período, conta e regime (só pagos × pagos e a pagar), todos pelo endereço
 * (`?inicio=&fim=&conta=&regime=competencia`).
 */

/** Caixa = só o que foi pago/recebido; competência = pela data, pago ou a pagar. */
export type Regime = "caixa" | "competencia";

export type FiltrosFinanceiro = {
  periodo: { inicio: string; fim: string };
  anterior: { inicio: string; fim: string };
  conta: string | null;
  regime: Regime;
  hoje: string;
};

export const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
export const ultimoDia = (d: string) =>
  new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).toISOString().slice(0, 10);
const somarMeses = (d: string, n: number) =>
  new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);

export function atalhosDePeriodo(hoje: string) {
  const mes = `${hoje.slice(0, 7)}-01`;
  return [
    { rotulo: "Mês atual", inicio: mes, fim: ultimoDia(mes) },
    { rotulo: "Mês passado", inicio: somarMeses(mes, -1), fim: ultimoDia(somarMeses(mes, -1)) },
    { rotulo: "Últimos 3 meses", inicio: somarMeses(mes, -2), fim: ultimoDia(mes) },
    { rotulo: "Últimos 6 meses", inicio: somarMeses(mes, -5), fim: ultimoDia(mes) },
    { rotulo: "Este ano", inicio: `${hoje.slice(0, 4)}-01-01`, fim: `${hoje.slice(0, 4)}-12-31` },
  ];
}

/** Troca os filtros mudando o endereço (o servidor lê de novo). */
export function useFiltros(f: FiltrosFinanceiro) {
  const router = useRouter();
  const pathname = usePathname();
  const [carregando, start] = useTransition();
  function navegar(muda: { inicio?: string; fim?: string; conta?: string | null; regime?: Regime }) {
    const q = new URLSearchParams();
    q.set("inicio", muda.inicio ?? f.periodo.inicio);
    q.set("fim", muda.fim ?? f.periodo.fim);
    const conta = muda.conta === undefined ? f.conta : muda.conta;
    if (conta) q.set("conta", conta);
    if ((muda.regime ?? f.regime) === "competencia") q.set("regime", "competencia");
    start(() => router.replace(`${pathname}?${q}`, { scroll: false }));
  }
  return { navegar, carregando };
}

export function PainelPeriodo({
  filtros: f,
  navegar,
  carregando,
  contas,
  acoes,
}: {
  filtros: FiltrosFinanceiro;
  navegar: ReturnType<typeof useFiltros>["navegar"];
  carregando: boolean;
  /** Com a lista, o seletor de conta aparece no painel. */
  contas?: ContaOpcao[];
  /** Botões extras ao lado do Filtrar (ex.: Exportar). */
  acoes?: React.ReactNode;
}) {
  const [datas, setDatas] = useState(f.periodo);
  // Período novo vindo do servidor: os campos de data acompanham.
  const [ultimo, setUltimo] = useState(f.periodo);
  if (ultimo !== f.periodo) {
    setUltimo(f.periodo);
    setDatas(f.periodo);
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {atalhosDePeriodo(f.hoje).map((a) => {
            const ativo = a.inicio === f.periodo.inicio && a.fim === f.periodo.fim;
            return (
              <button
                key={a.rotulo}
                type="button"
                aria-pressed={ativo}
                onClick={() => navegar({ inicio: a.inicio, fim: a.fim })}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  ativo
                    ? "bg-primary text-primary-foreground ring-primary"
                    : "bg-card ring-foreground/10 hover:ring-foreground/30",
                )}
              >
                {a.rotulo}
              </button>
            );
          })}
        </div>
        <Abas
          rotulo="O que entra na análise"
          opcoes={{ caixa: "Só pagos", competencia: "Pagos e a pagar" }}
          valor={f.regime}
          onValor={(regime) => navegar({ regime })}
        />
      </div>
      <form
        className={cn(
          "grid gap-2 sm:items-end",
          contas ? "sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_auto]" : "sm:grid-cols-[1fr_1fr_auto]",
        )}
        onSubmit={(e) => {
          e.preventDefault();
          if (datas.inicio && datas.fim && datas.inicio <= datas.fim) navegar(datas);
          else notificar.erro("Período inválido", "A data de início deve ser antes da data de fim.");
        }}
      >
        {contas && (
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2 lg:col-span-1">
            Conta
            <SelectNativo value={f.conta ?? ""} onChange={(e) => navegar({ conta: e.target.value || null })}>
              <option value="">Todas as contas (consolidado)</option>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                  {c.padrao ? " (padrão)" : ""}
                </option>
              ))}
            </SelectNativo>
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs font-medium">
          Data de início
          <CampoData value={datas.inicio} onChange={(e) => setDatas((d) => ({ ...d, inicio: e.target.value }))} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Data de fim
          <CampoData value={datas.fim} onChange={(e) => setDatas((d) => ({ ...d, fim: e.target.value }))} />
        </label>
        <div className={cn("flex gap-2", contas && "sm:col-span-2 lg:col-span-1")}>
          <Button type="submit" variant="outline" className="h-10 flex-1 lg:flex-none">
            Filtrar
          </Button>
          {acoes}
        </div>
      </form>
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        {carregando && <LoaderCircle className="size-3.5 animate-spin" />}
        {f.regime === "caixa"
          ? "Considera só o que já foi pago ou recebido."
          : "Considera tudo pela data do lançamento, pago ou a pagar."}{" "}
        Comparação com {dataBr(f.anterior.inicio)} a {dataBr(f.anterior.fim)}.
      </p>
    </section>
  );
}
