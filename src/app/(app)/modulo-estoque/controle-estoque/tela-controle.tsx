"use client";

import { useLayoutEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  ChefHat,
  CircleCheck,
  CircleDollarSign,
  Coins,
  Crown,
  Download,
  Flame,
  Layers,
  LoaderCircle,
  Package,
  PackageX,
  ShoppingBag,
  Sparkles,
  TimerOff,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatarMoeda, formatarPercentual } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { Paginacao, POR_PAGINA } from "../_comum/pecas";
import { dataBr, formatarQtd, SITUACOES, unidadeCurta, type Unidade } from "../_comum/tipos";
import { ORIGENS, type Origem } from "../posicoes/tipos";

import {
  calcularControle,
  CLASSES_ABC,
  PERIODOS,
  type Controle,
  type DiasPeriodo,
  type ItemControle,
  type LoteAlerta,
} from "./tipos";

const ICONE: Record<Origem, LucideIcon> = { insumo: Package, produto: ShoppingBag, preparacao: ChefHat };

const qtd = (n: number, u: Unidade) => `${formatarQtd(n)} ${unidadeCurta(u)}`;
const vezes = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}×`;

export function TelaControle({ itens }: { itens: ItemControle[] }) {
  const [origem, setOrigemEstado] = useState<Origem>("insumo");
  const [dias, setDiasEstado] = useState<DiasPeriodo>(30);
  const [pagina, setPagina] = useState(1);
  const [alertas, setAlertas] = useState(false);
  const [baixando, iniciarBaixa] = useTransition();

  // A página fica escondida (Activity) ao navegar: o modal fecha junto.
  useLayoutEffect(() => () => setAlertas(false), []);

  const doEstoque = useMemo(() => itens.filter((i) => i.origem === origem), [itens, origem]);
  const controle = useMemo(() => calcularControle(doEstoque, dias), [doEstoque, dias]);
  const periodo = PERIODOS.find((p) => p.dias === dias)!.rotulo;
  const estoque = ORIGENS.find((o) => o.valor === origem)!;

  function setOrigem(o: Origem) {
    setOrigemEstado(o);
    setPagina(1);
  }
  function setDias(d: DiasPeriodo) {
    setDiasEstado(d);
    setPagina(1);
  }

  function baixarRelatorio() {
    iniciarBaixa(async () => {
      try {
        const { baixarRelatorioControle } = await import("./relatorio");
        await baixarRelatorioControle(controle, origem, periodo);
      } catch {
        notificar.erro("Não foi possível gerar o relatório", "Tente novamente.");
      }
    });
  }

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
              <BarChart3 className="size-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Controle de estoque</h1>
              <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/85">
                Quanto você tem guardado, o que está saindo, o que precisa repor e onde está o dinheiro parado.
              </p>
            </div>
          </div>
          <Button
            variant="highlight"
            size="lg"
            className="h-11 shrink-0"
            onClick={baixarRelatorio}
            disabled={baixando || !doEstoque.length}
          >
            {baixando ? (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            ) : (
              <Download data-icon="inline-start" />
            )}
            Baixar relatório
          </Button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Segmentos
            rotulo="Estoque"
            valor={origem}
            onValor={setOrigem}
            opcoes={ORIGENS.map((o) => ({
              valor: o.valor,
              rotulo: o.plural,
              icone: ICONE[o.valor],
              extra: itens.filter((i) => i.origem === o.valor).length,
            }))}
          />
          <Segmentos
            rotulo="Período"
            valor={dias}
            onValor={setDias}
            opcoes={PERIODOS.map((p) => ({ valor: p.dias, rotulo: p.rotulo }))}
          />
        </div>
      </section>

      {!doEstoque.length ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <PackageX className="size-6" />
          </span>
          <div>
            <h2 className="font-semibold">Nada no estoque de {estoque.plural.toLowerCase()} ainda</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Os números aparecem aqui assim que você registrar entradas e saídas.
            </p>
          </div>
          <Button variant="outline" render={<Link href={estoque.href} />}>
            Abrir estoque de {estoque.plural.toLowerCase()}
            <ArrowUpRight data-icon="inline-end" />
          </Button>
        </section>
      ) : (
        <>
          <CardAtencao controle={controle} onVer={() => setAlertas(true)} />

          <div className="grid gap-4 lg:grid-cols-[1fr_17rem]">
            <DadosGerais controle={controle} origem={origem} periodo={periodo} />
            <CardSaude controle={controle} />
          </div>

          <Insights controle={controle} periodo={periodo} />

          <CurvaAbc controle={controle} periodo={periodo} pagina={pagina} onPagina={setPagina} />
        </>
      )}

      {alertas && <ModalAlertas controle={controle} onFechar={() => setAlertas(false)} />}
    </>
  );
}

function Segmentos<V extends string | number>({
  rotulo,
  valor,
  onValor,
  opcoes,
}: {
  rotulo: string;
  valor: V;
  onValor: (v: V) => void;
  opcoes: { valor: V; rotulo: string; icone?: LucideIcon; extra?: number }[];
}) {
  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className="flex w-full min-w-0 gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/15 lg:w-auto"
    >
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        const Icone = o.icone;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => onValor(o.valor)}
            className={cn(
              "flex min-h-9 min-w-0 flex-auto items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium whitespace-nowrap transition-colors sm:px-3 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none lg:flex-none",
              ativo ? "bg-white text-primary shadow-sm" : "text-primary-foreground/85 hover:bg-white/10",
            )}
          >
            {Icone && <Icone className="hidden size-4 sm:block" />}
            <span className="truncate">{o.rotulo}</span>
            {o.extra != null && (
              <span
                className={cn(
                  "hidden rounded-full px-1.5 text-xs tabular-nums sm:inline",
                  ativo ? "bg-primary-soft text-primary" : "bg-white/15",
                )}
              >
                {o.extra}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function CardAtencao({ controle, onVer }: { controle: Controle; onVer: () => void }) {
  const { paraRepor, vencidos, vencendo } = controle;
  const total = paraRepor.length + vencidos.length + vencendo.length;
  if (!total)
    return (
      <section className="flex items-center gap-4 rounded-2xl border border-success/25 bg-success/5 p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
          <CircleCheck className="size-6" />
        </span>
        <div>
          <h2 className="font-semibold">Tudo em ordem</h2>
          <p className="text-sm text-muted-foreground">
            Nenhum item abaixo do ponto de pedido e nenhum lote vencido ou vencendo nos próximos 7 dias.
          </p>
        </div>
      </section>
    );

  const partes = [
    paraRepor.length && plural(paraRepor.length, "item para repor", "itens para repor"),
    vencidos.length && plural(vencidos.length, "lote vencido", "lotes vencidos"),
    vencendo.length && plural(vencendo.length, "lote vence em até 7 dias", "lotes vencem em até 7 dias"),
  ].filter(Boolean) as string[];

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-highlight/40 bg-highlight-soft/60 p-5 sm:flex-row sm:items-center">
      <span className="relative flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
        <TriangleAlert className="size-6" />
        <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-white tabular-nums">
          {total}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Atenção necessária</h2>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {partes.map((p) => (
            <li key={p} className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-highlight-strong" aria-hidden />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <Button variant="highlight" size="lg" className="h-11" onClick={onVer}>
        Ver itens
      </Button>
    </section>
  );
}

function Metrica({
  rotulo,
  valor,
  detalhe,
  icone: Icone,
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  icone: LucideIcon;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icone className="size-3.5 text-highlight-strong" />
        {rotulo}
      </dt>
      <dd className="text-xl font-semibold tracking-tight tabular-nums">{valor}</dd>
      {detalhe && <dd className="text-xs text-muted-foreground">{detalhe}</dd>}
    </div>
  );
}

function DadosGerais({ controle: c, origem, periodo }: { controle: Controle; origem: Origem; periodo: string }) {
  const nome = ORIGENS.find((o) => o.valor === origem)!.plural;
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold">
        <Layers className="size-4 text-highlight-strong" />
        Dados gerais
      </h2>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
        <Metrica
          icone={Package}
          rotulo={nome}
          valor={String(c.itens.length)}
          detalhe={`${c.comSaldo} com saldo · ${plural(c.categorias, "categoria", "categorias")}`}
        />
        <Metrica icone={CircleDollarSign} rotulo="Valor em estoque" valor={formatarMoeda(c.valor)} detalhe="Saldo × custo de cada lote" />
        {origem === "insumo" ? (
          <Metrica
            icone={Coins}
            rotulo={`Consumo (CMV) · ${periodo}`}
            valor={formatarMoeda(c.cmv)}
            detalhe={`Não-CMV (embalagens): ${formatarMoeda(c.naoCmv)}`}
          />
        ) : (
          <Metrica
            icone={Coins}
            rotulo={`Custo das saídas · ${periodo}`}
            valor={formatarMoeda(c.consumo)}
            detalhe="Vendas, usos, perdas e vencimentos"
          />
        )}
        <Metrica
          icone={BarChart3}
          rotulo="Giro anual"
          valor={c.giro == null ? "–" : vezes(c.giro)}
          detalhe="Quantas vezes o estoque se renova num ano"
        />
        <Metrica
          icone={TimerOff}
          rotulo="Cobertura"
          valor={c.coberturaDias == null ? "–" : plural(Math.round(c.coberturaDias), "dia", "dias")}
          detalhe="Quanto o estoque dura no ritmo atual"
        />
        <Metrica
          icone={Flame}
          rotulo={`Perdas · ${periodo}`}
          valor={formatarMoeda(c.perdas)}
          detalhe="Perdas e vencimentos"
        />
      </dl>
    </section>
  );
}

function CardSaude({ controle: c }: { controle: Controle }) {
  const { fracao, adequados, comLimites } = c.saude;
  const raio = 42;
  const volta = 2 * Math.PI * raio;
  const cor = fracao == null ? "text-muted-foreground" : fracao >= 0.8 ? "text-success" : fracao >= 0.5 ? "text-highlight" : "text-destructive";
  const rotulo = fracao == null ? "Sem limites" : fracao >= 0.8 ? "Saudável" : fracao >= 0.5 ? "Atenção" : "Crítica";
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-5 text-center sm:p-6">
      <h2 className="self-start font-semibold">Saúde do estoque</h2>
      <div className="relative size-32">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={raio} fill="none" strokeWidth="9" className="stroke-muted" />
          {fracao != null && fracao > 0 && (
            <circle
              cx="50"
              cy="50"
              r={raio}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              stroke="currentColor"
              strokeDasharray={`${fracao * volta} ${volta}`}
              className={cn(cor, "transition-[stroke-dasharray] duration-500 motion-reduce:transition-none")}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">
            {fracao == null ? "–" : formatarPercentual(fracao, 0)}
          </span>
          <span className="text-xs text-muted-foreground">{rotulo}</span>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {comLimites
          ? `${adequados} de ${plural(comLimites, "item", "itens")} acima do ponto de pedido`
          : "Defina o mínimo dos itens (em Configurar) para acompanhar a saúde."}
      </p>
    </section>
  );
}

function Insights({ controle: c, periodo }: { controle: Controle; periodo: string }) {
  const caixas: { icone: LucideIcon; rotulo: string; valor: string; detalhe: string; cor: string }[] = [
    {
      icone: CircleDollarSign,
      rotulo: "Custo zerado",
      valor: String(c.custoZerado.length),
      detalhe: c.custoZerado.length
        ? c.custoZerado.slice(0, 3).map((i) => i.nome).join(", ") + (c.custoZerado.length > 3 ? "…" : "")
        : "Todos os itens com saldo têm custo",
      cor: "text-highlight-strong",
    },
    {
      icone: PackageX,
      rotulo: `Parados · ${periodo}`,
      valor: String(c.parados.length),
      detalhe: c.parados.length ? "Com saldo e nenhuma saída no período" : "Todo item com saldo teve saída",
      cor: "text-muted-foreground",
    },
    {
      icone: Crown,
      rotulo: "Mais valioso",
      valor: c.maisValioso?.nome ?? "–",
      detalhe: c.maisValioso ? `${formatarMoeda(c.maisValioso.cadastro.valor)} guardados` : "Sem saldo com custo",
      cor: "text-success",
    },
    {
      icone: Flame,
      rotulo: `Mais consumido · ${periodo}`,
      valor: c.maisConsumido?.item.nome ?? "–",
      detalhe: c.maisConsumido
        ? `${qtd(c.maisConsumido.quantidade, c.maisConsumido.item.unidade)} · ${formatarMoeda(c.maisConsumido.valor)}`
        : "Nenhuma saída no período",
      cor: "text-primary",
    },
  ];
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold">
        <Sparkles className="size-4 text-highlight-strong" />
        Insights
      </h2>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {caixas.map((x) => (
          <div key={x.rotulo} className="flex min-w-0 flex-col gap-1 rounded-xl bg-muted/50 p-4">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <x.icone className={cn("size-3.5", x.cor)} />
              {x.rotulo}
            </dt>
            <dd className="truncate text-lg font-semibold" title={x.valor}>
              {x.valor}
            </dd>
            <dd className="line-clamp-2 text-xs text-muted-foreground">{x.detalhe}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CurvaAbc({
  controle: c,
  periodo,
  pagina,
  onPagina,
}: {
  controle: Controle;
  periodo: string;
  pagina: number;
  onPagina: (p: number) => void;
}) {
  const total = Math.max(1, Math.ceil(c.abc.length / POR_PAGINA));
  const atual = Math.min(pagina, total);
  const visiveis = c.abc.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);
  const selo = { A: "bg-primary text-primary-foreground", B: "bg-primary/55 text-primary-foreground", C: "bg-primary/20 text-primary" };

  return (
    <section className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-strong">
          <BarChart3 className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold">Curva ABC</h2>
          <p className="text-sm text-muted-foreground">
            Itens pelo valor consumido ({periodo}): poucos itens costumam concentrar a maior parte do gasto.
          </p>
        </div>
      </div>

      {!c.abc.length ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center">
          <BarChart3 className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Nenhuma saída com custo no período. A curva aparece quando houver consumo, vendas ou perdas.
          </p>
        </div>
      ) : (
        <>
          <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Divisão do consumo por classe">
            {CLASSES_ABC.map(({ classe, cor, rotulo }) => {
              const r = c.resumoAbc[classe];
              if (r.parte <= 0) return null;
              return (
                <div
                  key={classe}
                  className={cn("h-full first:rounded-l-full last:rounded-r-full", cor)}
                  style={{ width: `${r.parte * 100}%` }}
                  title={`${rotulo}: ${formatarPercentual(r.parte)} do consumo · ${plural(r.itens, "item", "itens")}`}
                />
              );
            })}
          </div>

          <ul className="grid gap-3 sm:grid-cols-3">
            {CLASSES_ABC.map(({ classe, cor, rotulo, dica }) => {
              const r = c.resumoAbc[classe];
              return (
                <li key={classe} className="flex flex-col gap-1 rounded-xl border p-4">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className={cn("size-3 rounded-sm", cor)} aria-hidden />
                    {rotulo}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    {formatarPercentual(r.parte)}
                    <span className="ml-1.5 text-sm font-normal text-muted-foreground">do consumo</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {plural(r.itens, "item", "itens")} · {formatarMoeda(r.valor)}
                  </span>
                  <span className="text-xs text-muted-foreground">{dica}</span>
                </li>
              );
            })}
          </ul>

          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Item</th>
                  <th className="px-4 py-2.5 text-right font-medium">Saídas</th>
                  <th className="px-4 py-2.5 text-right font-medium">Valor</th>
                  <th className="px-4 py-2.5 text-right font-medium">% do total</th>
                  <th className="px-4 py-2.5 text-right font-medium">Acumulado</th>
                  <th className="px-4 py-2.5 text-center font-medium">Classe</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visiveis.map((l, n) => (
                  <tr key={l.item.chave} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{(atual - 1) * POR_PAGINA + n + 1}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-medium">{l.item.nome}</span>
                      <span className="block text-xs text-muted-foreground">{l.item.categoria}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{qtd(l.quantidade, l.item.unidade)}</td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatarMoeda(l.valor)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatarPercentual(l.parte)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatarPercentual(l.acumulado)}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={cn("inline-flex size-6 items-center justify-center rounded-md text-xs font-bold", selo[l.classe])}>
                        {l.classe}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {total > 1 && (
            <Paginacao
              pagina={atual}
              total={total}
              inicio={(atual - 1) * POR_PAGINA + 1}
              fim={Math.min(atual * POR_PAGINA, c.abc.length)}
              itens={c.abc.length}
              onPagina={onPagina}
            />
          )}
        </>
      )}
    </section>
  );
}

function ModalAlertas({ controle: c, onFechar }: { controle: Controle; onFechar: () => void }) {
  const vence = (l: LoteAlerta) =>
    l.dias < 0
      ? `venceu há ${plural(-l.dias, "dia", "dias")}`
      : l.dias === 0
        ? "vence hoje"
        : `vence em ${plural(l.dias, "dia", "dias")}`;
  const href = (i: ItemControle) => ORIGENS.find((o) => o.valor === i.origem)!.href;

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <ModalCabecalho
          tipo="novo"
          icone={TriangleAlert}
          titulo="Atenção necessária"
          descricao="Itens para repor e lotes vencidos ou perto de vencer."
        />
        <div className="flex flex-col gap-6 p-5 sm:p-6">
          {c.paraRepor.length > 0 && (
            <Grupo titulo="Para repor" total={c.paraRepor.length}>
              {c.paraRepor.map(({ item, situacao }) => (
                <Linha
                  key={item.chave}
                  nome={item.nome}
                  detalhe={`Saldo ${qtd(item.cadastro.quantidade, item.unidade)}${
                    item.cadastro.pontoPedido != null ? ` · pedido em ${qtd(item.cadastro.pontoPedido, item.unidade)}` : ""
                  }`}
                  selo={<span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", SITUACOES[situacao].selo)}>{SITUACOES[situacao].rotulo}</span>}
                  href={href(item)}
                />
              ))}
            </Grupo>
          )}
          {c.vencidos.length > 0 && (
            <Grupo titulo="Lotes vencidos" total={c.vencidos.length}>
              {c.vencidos.map((l, n) => (
                <Linha
                  key={`${l.item.chave}-${n}`}
                  nome={l.item.nome}
                  detalhe={`${l.lote ? `Lote ${l.lote} · ` : ""}${qtd(l.quantidade, l.item.unidade)} · ${dataBr(l.validade)}`}
                  selo={<span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">{vence(l)}</span>}
                  href={href(l.item)}
                />
              ))}
            </Grupo>
          )}
          {c.vencendo.length > 0 && (
            <Grupo titulo="Vencem em até 7 dias" total={c.vencendo.length}>
              {c.vencendo.map((l, n) => (
                <Linha
                  key={`${l.item.chave}-${n}`}
                  nome={l.item.nome}
                  detalhe={`${l.lote ? `Lote ${l.lote} · ` : ""}${qtd(l.quantidade, l.item.unidade)} · ${dataBr(l.validade)}`}
                  selo={<span className="rounded-full bg-highlight-soft px-2 py-0.5 text-xs font-medium text-highlight-foreground">{vence(l)}</span>}
                  href={href(l.item)}
                />
              ))}
            </Grupo>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Grupo({ titulo, total, children }: { titulo: string; total: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        {titulo}
        <span className="rounded-full bg-muted px-2 text-xs text-muted-foreground tabular-nums">{total}</span>
      </h3>
      <ul className="divide-y rounded-xl border">{children}</ul>
    </section>
  );
}

function Linha({ nome, detalhe, selo, href }: { nome: string; detalhe: string; selo: React.ReactNode; href: string }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{nome}</p>
        <p className="text-xs text-muted-foreground">{detalhe}</p>
      </div>
      {selo}
      <Link
        href={href}
        className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-label={`Abrir o estoque de ${nome}`}
        title="Abrir o estoque"
      >
        <ArrowUpRight className="size-4" />
      </Link>
    </li>
  );
}
