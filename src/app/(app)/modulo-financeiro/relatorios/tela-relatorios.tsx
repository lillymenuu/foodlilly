"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChartLine,
  ChartNoAxesColumn,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Gauge,
  GitFork,
  Landmark,
  LayoutDashboard,
  LoaderCircle,
  Plus,
  TriangleAlert,
} from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { SemDados } from "../_comum/pecas";
import { PainelPeriodo, useFiltros, type FiltrosFinanceiro } from "../_comum/periodo";
import { filtrarRegime, type LancamentoAnalise } from "../_comum/tipos";
import type { ContaOpcao } from "../gastos-recebimentos/tipos";
import { AbaDespesas } from "./aba-despesas";
import { AbaFluxo } from "./aba-fluxo";
import { AbaGeral } from "./aba-geral";
import { AbaIndicadores } from "./aba-indicadores";
import { AbaTemporal } from "./aba-temporal";

export type DadosSaldo = {
  /** Saldo no começo do período (contas abertas até lá). */
  inicio: number;
  /** Saldo hoje (todos os pagos). */
  atual: number;
  aberturas: { data: string; valor: number }[];
  /** Lançamentos antes da data do saldo inicial da conta (não mexem no saldo). */
  ignorar: string[];
};

/** O que todas as abas recebem. */
export type Contexto = {
  filtros: FiltrosFinanceiro;
  /** Todos os lançamentos do período (pagos e pendentes). */
  todos: LancamentoAnalise[];
  /** Os do período no regime escolhido. */
  lancs: LancamentoAnalise[];
  /** Os do período anterior no regime escolhido. */
  anteriores: LancamentoAnalise[];
  saldo: DadosSaldo;
};

const ABAS = [
  { chave: "geral", rotulo: "Visão geral", icone: LayoutDashboard },
  { chave: "fluxo", rotulo: "Fluxo visual", icone: GitFork },
  { chave: "temporal", rotulo: "Análise temporal", icone: ChartLine },
  { chave: "despesas", rotulo: "Despesas e alertas", icone: TriangleAlert },
  { chave: "indicadores", rotulo: "Indicadores", icone: Gauge },
] as const;
type Aba = (typeof ABAS)[number]["chave"];

export function TelaRelatorios(p: {
  contas: ContaOpcao[];
  filtros: FiltrosFinanceiro;
  lancamentos: LancamentoAnalise[];
  lancamentosAnteriores: LancamentoAnalise[];
  saldo: DadosSaldo;
  negocio: string;
}) {
  const f = p.filtros;
  const { navegar, carregando } = useFiltros(f);
  const [aba, setAba] = useState<Aba>("geral");
  const [exportando, setExportando] = useState(false);

  const ctx: Contexto = useMemo(
    () => ({
      filtros: f,
      todos: p.lancamentos,
      lancs: filtrarRegime(p.lancamentos, f.regime),
      anteriores: filtrarRegime(p.lancamentosAnteriores, f.regime),
      saldo: p.saldo,
    }),
    [f, p.lancamentos, p.lancamentosAnteriores, p.saldo],
  );
  const pendentes = p.lancamentos.length - ctx.lancs.length;

  async function exportar(formato: "pdf" | "excel") {
    setExportando(true);
    try {
      const [{ relatorioFinanceiro }, desenho] = await Promise.all([
        import("./exportar"),
        formato === "pdf"
          ? import("../../modulo-estoque/controle-estoque/pdf").then((m) => m.gerarPdf)
          : import("../../modulo-estoque/controle-estoque/excel").then((m) => m.gerarExcel),
      ]);
      const conta = p.contas.find((c) => c.id === f.conta)?.nome ?? null;
      await desenho(relatorioFinanceiro(ctx, conta), p.negocio);
    } catch {
      notificar.erro("Não deu para gerar o arquivo", "Tente de novo em instantes.");
    } finally {
      setExportando(false);
    }
  }

  if (p.contas.length === 0) {
    return (
      <section className="flex flex-col items-center gap-4 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Landmark className="size-7" />
        </span>
        <div>
          <h1 className="text-xl font-semibold">Cadastre uma conta para começar</h1>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Os gráficos são montados com os gastos e recebimentos lançados nas suas contas.
          </p>
        </div>
        <Button variant="highlight" size="lg" render={<Link href="/modulo-financeiro/contas" />}>
          <Plus data-icon="inline-start" />
          Cadastrar conta
        </Button>
      </section>
    );
  }

  return (
    <>
      <section className="relative flex items-start gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-strong p-5 text-primary-foreground sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-highlight/10" />
        <span className="relative flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
          <ChartNoAxesColumn className="size-6" />
        </span>
        <div className="relative">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Gráficos e relatórios</h1>
          <p className="mt-0.5 text-sm text-primary-foreground/85">
            Veja para onde vai o dinheiro, o ritmo do caixa e a saúde do negócio.
          </p>
        </div>
      </section>

      <PainelPeriodo
        filtros={f}
        navegar={navegar}
        carregando={carregando}
        contas={p.contas}
        acoes={
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="highlight" className="h-10 flex-1 lg:flex-none" disabled={exportando || !p.lancamentos.length} />
              }
            >
              {exportando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />}
              Exportar
              <ChevronDown data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 p-1.5">
              <DropdownMenuItem className="gap-2.5 px-2.5 py-2" onClick={() => exportar("pdf")}>
                <FileText />
                Relatório em PDF
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2.5 px-2.5 py-2" onClick={() => exportar("excel")}>
                <FileSpreadsheet />
                Planilha Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <div role="tablist" aria-label="Análises" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:grid lg:grid-cols-5">
        {ABAS.map((a) => (
          <button
            key={a.chave}
            type="button"
            role="tab"
            aria-selected={aba === a.chave}
            onClick={() => setAba(a.chave)}
            className={cn(
              "flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              aba === a.chave
                ? "bg-primary-soft text-primary ring-primary/40"
                : "bg-card ring-foreground/10 hover:ring-foreground/25",
            )}
          >
            <a.icone className="size-4" />
            {a.rotulo}
          </button>
        ))}
      </div>

      <div className={cn("flex flex-col gap-6 transition-opacity", carregando && "opacity-60")}>
        {ctx.todos.length === 0 ? (
          <SemDados texto="Não há lançamentos neste período. Escolha outro período ou lance os gastos e recebimentos." />
        ) : ctx.lancs.length === 0 && aba !== "temporal" && aba !== "despesas" ? (
          <section className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center">
            <h2 className="font-semibold">Nada pago neste período ainda</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Há {pendentes} {pendentes === 1 ? "lançamento" : "lançamentos"} a pagar ou receber.
            </p>
            <Button variant="outline" onClick={() => navegar({ regime: "competencia" })}>
              Ver pagos e a pagar
            </Button>
          </section>
        ) : aba === "geral" ? (
          <AbaGeral ctx={ctx} />
        ) : aba === "fluxo" ? (
          <AbaFluxo ctx={ctx} />
        ) : aba === "temporal" ? (
          <AbaTemporal ctx={ctx} />
        ) : aba === "despesas" ? (
          <AbaDespesas ctx={ctx} />
        ) : (
          <AbaIndicadores ctx={ctx} />
        )}
      </div>
    </>
  );
}
