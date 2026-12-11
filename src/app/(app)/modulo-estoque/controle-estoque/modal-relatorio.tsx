"use client";

import { useState, useTransition } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  CalendarRange,
  CircleCheck,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  ShoppingCart,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { hojeBr, type Posicao, type Responsavel } from "../_comum/tipos";
import { ORIGENS, type Origem } from "../posicoes/tipos";

import { movimentosDoPeriodo } from "./actions";
import { montarRelatorio, TIPOS_RELATORIO, type TipoRelatorio } from "./relatorios";
import { inicioPeriodo, type ItemControle } from "./tipos";

const ICONE: Record<TipoRelatorio, LucideIcon> = {
  estado: ClipboardList,
  inventario: CalendarRange,
  movimentacoes: ArrowLeftRight,
  ajustes: SlidersHorizontal,
  compras: ShoppingCart,
  indicadores: BarChart3,
};

const FORMATOS = [
  { valor: "pdf", rotulo: "PDF", icone: FileText, dica: "Pronto para imprimir e compartilhar." },
  { valor: "excel", rotulo: "Excel (.xlsx)", icone: FileSpreadsheet, dica: "Planilha com os números, para filtrar e fazer contas." },
] as const;
type Formato = (typeof FORMATOS)[number]["valor"];

/** "2026-11-10" -> "10 de novembro de 2026". */
const dataLonga = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

const rotuloCampo = "text-sm font-medium";

export function ModalRelatorio({
  itens,
  posicoes,
  responsaveis,
  negocio,
  origemTela,
  diasTela,
  rotuloPeriodoTela,
  onFechar,
}: {
  itens: ItemControle[];
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  negocio: string;
  origemTela: Origem;
  diasTela: number;
  rotuloPeriodoTela: string;
  onFechar: () => void;
}) {
  const hoje = hojeBr();
  const [tipo, setTipo] = useState<TipoRelatorio>("estado");
  const [origem, setOrigem] = useState<Origem | "todos">(origemTela);
  const [formato, setFormato] = useState<Formato>("pdf");
  const [inicio, setInicio] = useState(() => inicioPeriodo(31, hoje));
  const [fim, setFim] = useState(hoje);
  const [gerando, iniciar] = useTransition();

  const config = TIPOS_RELATORIO.find((t) => t.valor === tipo)!;
  // Indicadores são de um estoque por vez (somar os três contaria o consumo duas vezes).
  const origemEfetiva: Origem | null =
    origem === "todos" ? (tipo === "indicadores" ? origemTela : null) : origem;
  const erroPeriodo = !config.comPeriodo
    ? null
    : !inicio || !fim
      ? "Informe as duas datas."
      : inicio > fim
        ? "A data inicial deve ser antes da final."
        : fim > hoje
          ? "A data final não pode passar de hoje."
          : null;

  function baixar() {
    if (erroPeriodo) return;
    iniciar(async () => {
      try {
        let movimentos: Awaited<ReturnType<typeof movimentosDoPeriodo>> | null = null;
        if (config.comPeriodo) {
          movimentos = await movimentosDoPeriodo(inicio);
          if (!movimentos.ok) {
            notificar.erro("Não foi possível gerar o relatório", movimentos.erro);
            return;
          }
        }
        const relatorio = montarRelatorio(tipo, {
          itens,
          origem: origemEfetiva,
          posicoes,
          responsaveis,
          inicio,
          fim,
          movimentos: movimentos?.ok ? movimentos.movimentos : [],
          diasTela,
          rotuloPeriodoTela,
          hoje,
        });
        if (formato === "pdf") {
          const { gerarPdf } = await import("./pdf");
          await gerarPdf(relatorio, negocio);
        } else {
          const { gerarExcel } = await import("./excel");
          await gerarExcel(relatorio, negocio);
        }
        notificar.sucesso("Relatório gerado", `${relatorio.titulo} em ${formato === "pdf" ? "PDF" : "Excel"}.`);
        onFechar();
      } catch {
        notificar.erro("Não foi possível gerar o relatório", "Tente novamente.");
      }
    });
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && !gerando && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        <ModalCabecalho
          tipo="entrada"
          icone={Download}
          titulo="Baixar relatório"
          descricao="Escolha o relatório, o estoque e o formato do arquivo."
        />
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <fieldset className="flex flex-col gap-2">
            <legend className={cn(rotuloCampo, "mb-2")}>Tipo de relatório</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {TIPOS_RELATORIO.map((t) => {
                const Icone = ICONE[t.valor];
                const ativo = t.valor === tipo;
                return (
                  <button
                    key={t.valor}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setTipo(t.valor)}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      ativo ? "border-primary bg-primary-soft ring-1 ring-primary" : "hover:bg-muted/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                        ativo ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icone className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block text-sm font-semibold", ativo && "text-primary")}>{t.rotulo}</span>
                      <span className="block text-xs text-muted-foreground">{t.descricao}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className={cn(rotuloCampo, "mb-2")}>Estoque</legend>
            <div className="flex flex-wrap gap-2">
              {[{ valor: "todos" as const, plural: "Todos" }, ...ORIGENS]
                .filter((o) => !(tipo === "indicadores" && o.valor === "todos"))
                .map((o) => {
                  const ativo = (origemEfetiva ?? "todos") === o.valor;
                  return (
                    <button
                      key={o.valor}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setOrigem(o.valor)}
                      className={cn(
                        "h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        ativo ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted/60",
                      )}
                    >
                      {o.plural}
                    </button>
                  );
                })}
            </div>
            {tipo === "indicadores" && (
              <p className="text-xs text-muted-foreground">
                Um estoque por vez, no período da tela ({rotuloPeriodoTela}).
              </p>
            )}
          </fieldset>

          {config.comPeriodo && (
            <fieldset className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-primary-soft/50 p-4">
              <legend className="sr-only">Período</legend>
              <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                <CalendarRange className="size-4" />
                Período
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className={rotuloCampo}>Data inicial</span>
                  <Input type="date" value={inicio} max={hoje} onChange={(e) => setInicio(e.target.value)} className="h-10 bg-card" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className={rotuloCampo}>Data final</span>
                  <Input type="date" value={fim} max={hoje} onChange={(e) => setFim(e.target.value)} className="h-10 bg-card" />
                </label>
              </div>
              {erroPeriodo ? (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {erroPeriodo}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  De {dataLonga(inicio)} até {dataLonga(fim)}.
                </p>
              )}
            </fieldset>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className={cn(rotuloCampo, "mb-2")}>Formato do arquivo</legend>
            <div className="grid grid-cols-2 gap-2">
              {FORMATOS.map((f) => {
                const ativo = f.valor === formato;
                return (
                  <button
                    key={f.valor}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setFormato(f.valor)}
                    className={cn(
                      "flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      ativo ? "border-primary bg-primary-soft text-primary ring-1 ring-primary" : "hover:bg-muted/60",
                    )}
                  >
                    <f.icone className="size-4" />
                    {f.rotulo}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">{FORMATOS.find((f) => f.valor === formato)!.dica}</p>
          </fieldset>

          <section className="rounded-xl bg-muted/60 p-4">
            <h3 className="text-sm font-semibold">O relatório inclui</h3>
            <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted-foreground">
              {config.inclui.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
                  {t}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="sticky bottom-0 grid grid-cols-2 gap-3 border-t bg-muted/40 p-5 backdrop-blur sm:p-6">
          <DialogClose render={<Button variant="outline" size="lg" className="h-11" disabled={gerando} />}>
            Cancelar
          </DialogClose>
          <Button size="lg" className="h-11" onClick={baixar} disabled={gerando || Boolean(erroPeriodo)}>
            {gerando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />}
            {gerando ? "Gerando..." : "Baixar relatório"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
