"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  CalendarHeart,
  ClipboardList,
  HandCoins,
  LayoutDashboard,
  MessageCircle,
  Plus,
  Receipt,
  Truck,
  Wallet,
} from "lucide-react";
import { cn } from "cn";

import { ANIMACAO, Abas, Caixa, EIXO, GRADE, MESES } from "@/components/graficos-base";
import { Indicador } from "@/components/indicador";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { ChartContainer } from "@/components/ui/chart";
import { formatarMoeda } from "@/lib/numero-br";
import { normalizar, plural } from "@/lib/texto";

import { Cabecalho, Vazio } from "../../dashboard/graficos";
import { ModalEncomenda } from "../_comum/modal-encomenda";
import type { ContextoEntrega } from "../_comum/entregas";
import {
  dataCurta,
  diaDaSemana,
  diasEntre,
  ETAPAS_PRODUCAO,
  financeiro,
  fimDoMes,
  linkWhatsapp,
  pendenteDeEntrega,
  PRODUCAO,
  proximaData,
  resumoItens,
  somarDias,
  TIPOS_ENTREGA,
  type Cliente,
  type Encomenda,
  type ProdutoCatalogo,
} from "../_comum/tipos";

type Periodo = "mes" | "d30" | "ano";
const PERIODOS: Record<Periodo, string> = { mes: "Este mês", d30: "30 dias", ano: "Este ano" };

const moedaCurta = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const qtd = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Período atual e o anterior, do mesmo tamanho. */
function intervalos(p: Periodo, hoje: string) {
  if (p === "mes") {
    const inicio = `${hoje.slice(0, 7)}-01`;
    const antFim = somarDias(inicio, -1);
    return { inicio, fim: fimDoMes(hoje), antInicio: `${antFim.slice(0, 7)}-01`, antFim };
  }
  if (p === "ano") {
    const a = +hoje.slice(0, 4);
    return { inicio: `${a}-01-01`, fim: `${a}-12-31`, antInicio: `${a - 1}-01-01`, antFim: `${a - 1}-12-31` };
  }
  const inicio = somarDias(hoje, -29);
  return { inicio, fim: hoje, antInicio: somarDias(inicio, -30), antFim: somarDias(inicio, -1) };
}

const variacao = (atual: number, anterior: number) => (anterior > 0 ? (atual - anterior) / anterior : null);

export function TelaPainel({
  encomendas,
  clientes,
  catalogo,
  entrega,
  hoje,
}: {
  encomendas: Encomenda[];
  clientes: Cliente[];
  catalogo: ProdutoCatalogo[];
  entrega: ContextoEntrega;
  hoje: string;
}) {
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [metrica, setMetrica] = useState<"valor" | "quantidade">("valor");
  const [nova, setNova] = useState(false);
  useLayoutEffect(() => () => setNova(false), []);

  const { inicio, fim, antInicio, antFim } = intervalos(periodo, hoje);
  const ativas = encomendas.filter((e) => !e.canceladaEm);
  const doPeriodo = ativas.filter((e) => e.dataEntrega >= inicio && e.dataEntrega <= fim);
  const anterior = ativas.filter((e) => e.dataEntrega >= antInicio && e.dataEntrega <= antFim);
  const soma = (l: Encomenda[]) => l.reduce((s, e) => s + e.total, 0);
  const aReceber = (l: Encomenda[]) => l.reduce((s, e) => s + Math.max(0, e.total - e.valorRecebido), 0);
  const fat = soma(doPeriodo);
  const fatAnt = soma(anterior);
  const ticket = doPeriodo.length ? fat / doPeriodo.length : 0;
  const ticketAnt = anterior.length ? fatAnt / anterior.length : 0;
  const recebido = doPeriodo.reduce((s, e) => s + Math.min(e.valorRecebido, e.total), 0);

  const atrasadas = ativas.filter((e) => pendenteDeEntrega(e) && e.dataEntrega < hoje);
  const proximas = ativas
    .filter((e) => pendenteDeEntrega(e) && e.dataEntrega <= somarDias(hoje, 7))
    .sort((a, b) => a.dataEntrega.localeCompare(b.dataEntrega) || (a.horaEntrega ?? "99").localeCompare(b.horaEntrega ?? "99"));
  const pendentes = ativas.filter(pendenteDeEntrega);

  // Série do gráfico: por dia (mês e 30 dias) ou por mês (ano).
  const serie = (() => {
    const pontos: { chave: string; rotulo: string; titulo: string; valor: number; quantidade: number }[] = [];
    if (periodo === "ano") {
      for (let m = 0; m < 12; m++) {
        const chave = `${inicio.slice(0, 4)}-${String(m + 1).padStart(2, "0")}`;
        pontos.push({ chave, rotulo: MESES[m], titulo: `${MESES[m]}/${inicio.slice(2, 4)}`, valor: 0, quantidade: 0 });
      }
    } else {
      for (let d = inicio; d <= fim; d = somarDias(d, 1))
        pontos.push({ chave: d, rotulo: d.slice(8, 10), titulo: `${diaDaSemana(d)}, ${dataCurta(d)}`, valor: 0, quantidade: 0 });
    }
    const indice = new Map(pontos.map((p, i) => [p.chave, i]));
    for (const e of doPeriodo) {
      const i = indice.get(periodo === "ano" ? e.dataEntrega.slice(0, 7) : e.dataEntrega);
      if (i === undefined) continue;
      pontos[i].valor += e.total;
      pontos[i].quantidade += 1;
    }
    return pontos;
  })();

  const produtos = (() => {
    const m = new Map<string, { nome: string; quantidade: number; valor: number }>();
    for (const e of doPeriodo)
      for (const i of e.itens) {
        const chave = i.fichaId ?? normalizar(i.nome);
        const x = m.get(chave) ?? { nome: i.nome, quantidade: 0, valor: 0 };
        x.quantidade += i.quantidade;
        x.valor += i.quantidade * i.precoUnitario;
        m.set(chave, x);
      }
    return [...m.values()].sort((a, b) => b.quantidade - a.quantidade).slice(0, 6);
  })();

  const melhores = (() => {
    const m = new Map<string, { nome: string; pedidos: number; valor: number }>();
    for (const e of doPeriodo) {
      if (!e.clienteId) continue;
      const x = m.get(e.clienteId) ?? { nome: e.clienteNome ?? "Cliente", pedidos: 0, valor: 0 };
      x.pedidos += 1;
      x.valor += e.total;
      m.set(e.clienteId, x);
    }
    return [...m.values()].sort((a, b) => b.valor - a.valor).slice(0, 5);
  })();

  const datas = clientes
    .flatMap((c) => c.datas.map((d) => ({ cliente: c, d, ...proximaData(d, hoje) })))
    .filter((x) => x.dias <= 30)
    .sort((a, b) => a.dias - b.dias)
    .slice(0, 6);

  const temDados = encomendas.length > 0;

  return (
    <>
      <section className="relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-strong p-5 text-primary-foreground sm:flex-row sm:items-center sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-highlight/10" />
        <div className="relative flex flex-1 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <LayoutDashboard className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Painel de encomendas</h1>
            <p className="mt-0.5 text-sm text-primary-foreground/85">Quanto entrou, o que está para sair e quem mais compra.</p>
          </div>
        </div>
        <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center">
          <div role="radiogroup" aria-label="Período" className="grid grid-cols-3 gap-0.5 rounded-lg bg-white/12 p-0.5 sm:flex">
            {(Object.keys(PERIODOS) as Periodo[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={periodo === k}
                onClick={() => setPeriodo(k)}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
                  periodo === k ? "bg-card text-foreground shadow-xs" : "text-primary-foreground/90 hover:bg-white/10",
                )}
              >
                {PERIODOS[k]}
              </button>
            ))}
          </div>
          <Button variant="highlight" size="lg" className="h-10 w-full sm:w-auto" onClick={() => setNova(true)}>
            <Plus data-icon="inline-start" />
            Nova encomenda
          </Button>
        </div>
      </section>

      {atrasadas.length > 0 && (
        <Link href="/modulo-encomendas/pedidos" className="flex items-center gap-3 rounded-2xl bg-destructive/8 p-4 text-sm ring-1 ring-destructive/20 transition-colors hover:bg-destructive/12">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <span className="flex-1">
            <strong>{plural(atrasadas.length, "encomenda atrasada", "encomendas atrasadas")}</strong>: a data de entrega passou e ainda não foram marcadas como entregues.
          </span>
          <ArrowRight className="size-4 shrink-0" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={ClipboardList} rotulo="Encomendas" valor={String(doPeriodo.length)} variacao={variacao(doPeriodo.length, anterior.length)} detalhe={anterior.length ? "vs. período anterior" : "sem encomendas no período anterior"} />
        <Indicador icone={Wallet} rotulo="Faturamento" valor={formatarMoeda(fat)} variacao={variacao(fat, fatAnt)} detalhe="soma das encomendas" />
        <Indicador icone={Receipt} rotulo="Ticket médio" valor={formatarMoeda(ticket)} variacao={variacao(ticket, ticketAnt)} detalhe="por encomenda" />
        <Indicador icone={HandCoins} rotulo="A receber" valor={formatarMoeda(aReceber(doPeriodo))} detalhe={`${formatarMoeda(recebido)} já recebido`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Próximas entregas */}
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-2">
          <Cabecalho titulo="Próximas entregas" subtitulo="Atrasadas, hoje e próximos 7 dias, ainda não entregues">
            <Link href="/modulo-encomendas/pedidos" className="text-sm font-medium text-primary hover:underline">
              Ver pedidos
            </Link>
          </Cabecalho>
          {proximas.length ? (
            <ul className="divide-y">
              {proximas.slice(0, 8).map((e) => {
                const dias = diasEntre(hoje, e.dataEntrega);
                const fin = financeiro(e);
                return (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className={cn("flex w-16 shrink-0 flex-col items-center rounded-xl py-1.5 text-center", dias < 0 ? "bg-destructive/10 text-destructive" : dias === 0 ? "bg-highlight-soft text-highlight-foreground" : "bg-muted")}>
                      <span className="text-[10px] font-semibold uppercase">{dias < 0 ? "Atrasada" : dias === 0 ? "Hoje" : dias === 1 ? "Amanhã" : diaDaSemana(e.dataEntrega).slice(0, 3)}</span>
                      <span className="text-sm font-bold tabular-nums">{dias < 0 || dias > 1 ? dataCurta(e.dataEntrega) : (e.horaEntrega ?? dataCurta(e.dataEntrega))}</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        <span className="text-muted-foreground">#{e.numero}</span> {e.clienteNome ?? "Sem cliente"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{resumoItens(e.itens)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatarMoeda(e.total)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {PRODUCAO[e.producao].rotulo}
                        {e.tipoEntrega ? ` · ${TIPOS_ENTREGA[e.tipoEntrega]}` : ""}
                        {fin !== "pago" ? " · a receber" : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vazio texto="Nada para entregar nos próximos 7 dias." href="/modulo-encomendas/pedidos" acao="Ver pedidos" />
          )}
        </section>

        {/* Situação */}
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Cabecalho titulo="A entregar" subtitulo={`${plural(pendentes.length, "encomenda pendente", "encomendas pendentes")}, de qualquer data`} />
          <Barras
            itens={ETAPAS_PRODUCAO.map((p) => ({ rotulo: PRODUCAO[p].rotulo, valor: pendentes.filter((e) => e.producao === p).length }))}
            total={pendentes.length}
            cor="bg-primary"
          />
          <div className="border-t pt-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Truck className="size-4 text-muted-foreground" />
              Como sai
            </p>
            <Barras
              itens={[
                { rotulo: "Retirada", valor: pendentes.filter((e) => e.tipoEntrega === "retirada").length },
                { rotulo: "Entrega", valor: pendentes.filter((e) => e.tipoEntrega === "entrega").length },
                { rotulo: "Não definido", valor: pendentes.filter((e) => !e.tipoEntrega).length },
              ]}
              total={pendentes.length}
              cor="bg-chart-2"
            />
          </div>
        </section>
      </div>

      {/* Gráfico */}
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <Cabecalho titulo="Encomendas no período" subtitulo={periodo === "ano" ? "Por mês da entrega" : "Por dia da entrega"}>
          <Abas rotulo="Mostrar" opcoes={{ valor: "Valor", quantidade: "Quantidade" }} valor={metrica} onValor={setMetrica} />
        </Cabecalho>
        {doPeriodo.length ? (
          <ChartContainer config={{ v: { label: "Encomendas", color: "var(--chart-1)" } }} className="aspect-auto h-64 w-full">
            <BarChart data={serie} margin={{ top: 22, right: 4, left: metrica === "valor" ? 4 : -24, bottom: 0 }}>
              <defs>
                <linearGradient id="grad-enc" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-2)" />
                  <stop offset="100%" stopColor="var(--chart-1)" />
                </linearGradient>
              </defs>
              <CartesianGrid {...GRADE} />
              <XAxis dataKey="rotulo" {...EIXO} interval={periodo === "ano" ? 0 : "preserveStartEnd"} minTickGap={8} />
              <YAxis {...EIXO} allowDecimals={false} width={metrica === "valor" ? 64 : 40} tickFormatter={(v: number) => (metrica === "valor" ? moedaCurta(v) : String(v))} />
              <Tooltip
                cursor={{ fill: "var(--muted)", radius: 6 }}
                content={({ active, payload }) => {
                  const d = payload?.[0]?.payload as (typeof serie)[number] | undefined;
                  if (!active || !d) return null;
                  return (
                    <Caixa
                      titulo={d.titulo}
                      linhas={[
                        { cor: "var(--chart-1)", rotulo: "Valor", valor: formatarMoeda(d.valor) },
                        { rotulo: "Encomendas", valor: String(d.quantidade) },
                      ]}
                    />
                  );
                }}
              />
              <Bar dataKey={metrica} fill="url(#grad-enc)" radius={8} maxBarSize={periodo === "ano" ? 36 : 18} {...ANIMACAO}>
                {periodo === "ano" && (
                  <LabelList dataKey={metrica} position="top" offset={8} fontSize={11} fill="var(--muted-foreground)" formatter={(v) => (Number(v) ? (metrica === "valor" ? moedaCurta(Number(v)) : String(v)) : "")} />
                )}
              </Bar>
            </BarChart>
          </ChartContainer>
        ) : (
          <Vazio texto={temDados ? "Nenhuma encomenda com entrega neste período." : "Lance a primeira encomenda para ver o gráfico aqui."} href="/modulo-encomendas/pedidos" acao="Ir para pedidos" />
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Cabecalho titulo="Mais pedidos" subtitulo="Itens das encomendas do período" />
          {produtos.length ? (
            <ul className="flex flex-col gap-3">
              {produtos.map((p) => (
                <li key={p.nome}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate">{p.nome}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{qtd(p.quantidade)} un.</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-gradient-to-r from-chart-1 to-chart-2" style={{ width: `${(p.quantidade / produtos[0].quantidade) * 100}%` }} />
                    </div>
                    <span className="w-16 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{moedaCurta(p.valor)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Vazio texto="Os produtos mais pedidos aparecem aqui." href="/modulo-encomendas/pedidos" acao="Ir para pedidos" />
          )}
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Cabecalho titulo="Melhores clientes" subtitulo="Quem mais comprou no período">
            <Link href="/modulo-encomendas/clientes" className="text-sm font-medium text-primary hover:underline">
              Clientes
            </Link>
          </Cabecalho>
          {melhores.length ? (
            <ol className="flex flex-col gap-2.5">
              {melhores.map((c, i) => (
                <li key={c.nome + i} className="flex items-center gap-3">
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", i === 0 ? "bg-highlight text-highlight-foreground" : "bg-muted")}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.nome}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{plural(c.pedidos, "pedido", "pedidos")}</span>
                  <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">{formatarMoeda(c.valor)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Vazio texto="Escolha o cliente nas encomendas para ver quem mais compra." href="/modulo-encomendas/clientes" acao="Cadastrar clientes" />
          )}
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6 lg:col-span-2 xl:col-span-1">
          <Cabecalho titulo="Datas importantes" subtitulo="Próximos 30 dias: hora de oferecer" />
          {datas.length ? (
            <ul className="flex flex-col gap-2.5">
              {datas.map(({ cliente, d, dias, idade }) => {
                const zap = linkWhatsapp(cliente.whatsapp, `Olá, ${cliente.nome.split(" ")[0]}! Vi que está chegando ${d.descricao.toLowerCase()}. Que tal encomendar algo especial?`);
                return (
                  <li key={cliente.id + d.descricao} className="flex items-center gap-3">
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", dias <= 7 ? "bg-highlight-soft text-highlight-strong" : "bg-muted text-muted-foreground")}>
                      <CalendarHeart className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{cliente.nome}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {d.descricao} · {String(d.dia).padStart(2, "0")}/{String(d.mes).padStart(2, "0")}
                        {idade ? ` · ${idade} anos` : ""} · {dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`}
                      </p>
                    </div>
                    {zap && (
                      <a href={zap} target="_blank" rel="noopener noreferrer" aria-label={`Chamar ${cliente.nome} no WhatsApp`} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-success hover:bg-success/10">
                        <MessageCircle className="size-4" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vazio texto="Cadastre aniversários e datas da família dos clientes para lembrar de oferecer no dia certo." href="/modulo-encomendas/clientes" acao="Ir para clientes" />
          )}
        </section>
      </div>

      {nova && (
        <ModalEncomenda
          clientes={clientes}
          catalogo={catalogo}
          entrega={entrega}
          hoje={hoje}
          onFechar={() => setNova(false)}
          onSalva={(t, d) => {
            setNova(false);
            notificar.sucesso(t, d);
          }}
        />
      )}
    </>
  );
}

function Barras({ itens, total, cor }: { itens: { rotulo: string; valor: number }[]; total: number; cor: string }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {itens.map((i) => (
        <li key={i.rotulo}>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{i.rotulo}</span>
            <span className="font-semibold tabular-nums">{i.valor}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", cor)} style={{ width: `${total ? (i.valor / total) * 100 : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
