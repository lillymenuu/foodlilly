"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { ChevronDown, FileDown, HandCoins, History, LoaderCircle, RotateCcw, Users } from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { diaBrasilia, entregasParaAcerto, situacaoAcerto, textoPagamento, type Acerto, type Entregador, type EntregaAcerto } from "../_comum/entregas";
import { dataBr, dataCurta } from "../_comum/tipos";
import { excluirAcerto } from "./actions";
import type { DadosEntregas } from "./dados";
import { ModalFecharAcerto } from "./modais";
import { FiltrosPeriodo, ordenar, Selo } from "./pecas";

export function AbaAcerto({ encomendas, avulsas, acertos, entrega: ctx, negocio, hoje }: DadosEntregas) {
  const [de, setDe] = useState(`${hoje.slice(0, 7)}-01`);
  const [ate, setAte] = useState(hoje);
  const [fEntregador, setFEntregador] = useState("");
  const [fechar, setFechar] = useState<string | null>(null);
  useLayoutEffect(() => () => setFechar(null), []);

  const [inicio, fim] = ordenar(de, ate);
  const lista = entregasParaAcerto(encomendas, avulsas, ctx, inicio, fim);
  const cards = ctx.entregadores
    .filter((e) => !fEntregador || e.id === fEntregador)
    .map((e) => ({ e, s: situacaoAcerto(e, lista, acertos), minhas: lista.filter((x) => x.entregadorId === e.id) }))
    .filter(({ e, minhas }) => e.ativo || minhas.length > 0 || e.id === fEntregador);

  const historico = acertos.filter((a) => a.fim >= inicio && a.inicio <= fim && (!fEntregador || a.entregadorId === fEntregador));
  const nomes = new Map(ctx.entregadores.map((e) => [e.id, e.nome]));
  const aberto = fechar ? cards.find((c) => c.e.id === fechar) : undefined;

  return (
    <>
      <FiltrosPeriodo de={de} ate={ate} entregador={fEntregador} entregadores={ctx.entregadores} onDe={setDe} onAte={setAte} onEntregador={setFEntregador} />

      {cards.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-6 py-12 text-center ring-1 ring-foreground/10">
          <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
            <Users className="size-6" />
          </span>
          <p className="font-medium">Nenhum entregador para acertar</p>
          <p className="max-w-sm text-sm text-muted-foreground">Cadastre os entregadores na aba Entregadores e escolha quem leva cada encomenda.</p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {cards.map(({ e, s, minhas }) => (
            <CardAcerto
              key={e.id}
              e={e}
              s={s}
              minhas={minhas}
              onFechar={() => setFechar(e.id)}
              onPdf={async () => {
                try {
                  const { pdfAcerto } = await import("./pdf-acerto");
                  await pdfAcerto({ negocio, entregador: e, inicio, fim, entregas: minhas, diasPendentes: s.diasPendentes, total: s.devido, pago: s.pago, saldo: s.saldo });
                } catch (erro) {
                  console.error(erro);
                  notificar.erro("Não foi possível gerar o PDF");
                }
              }}
            />
          ))}
        </div>
      )}

      {historico.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <History className="size-4" />
            Acertos fechados
          </h2>
          <ul className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
            {historico.map((a) => (
              <LinhaAcerto key={a.id} a={a} nome={nomes.get(a.entregadorId) ?? "—"} />
            ))}
          </ul>
        </section>
      )}

      {aberto && (
        <ModalFecharAcerto
          entregador={aberto.e}
          inicio={inicio}
          fim={fim}
          entregas={aberto.s.pendentes.reduce((t, x) => t + x.quantidade, 0)}
          diarias={aberto.s.diasPendentes.length}
          saldo={aberto.s.saldo}
          onFechar={() => setFechar(null)}
        />
      )}
    </>
  );
}

function CardAcerto({
  e,
  s,
  minhas,
  onFechar,
  onPdf,
}: {
  e: Entregador;
  s: ReturnType<typeof situacaoAcerto>;
  minhas: EntregaAcerto[];
  onFechar: () => void;
  onPdf: () => Promise<void>;
}) {
  const [detalhes, setDetalhes] = useState(false);
  const [gerando, setGerando] = useState(false);
  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{e.nome}</p>
          <p className="text-sm text-muted-foreground">{textoPagamento(e, formatarMoeda)}</p>
        </div>
        {!e.ativo && <Selo className="bg-muted text-muted-foreground">Inativo</Selo>}
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Numero rotulo="Entregas" valor={String(s.entregas)} />
        <Numero rotulo="Total devido" valor={formatarMoeda(s.devido)} />
        <Numero rotulo="Já pago" valor={formatarMoeda(s.pago)} />
        <Numero rotulo="Saldo" valor={formatarMoeda(s.saldo)} destaque={s.saldo > 0} />
      </dl>
      {s.diasPendentes.length > 0 && (
        <p className="-mt-1 text-xs text-muted-foreground">
          Inclui {plural(s.diasPendentes.length, "diária", "diárias")} de {formatarMoeda(e.diaria)}.
        </p>
      )}

      {minhas.length > 0 && (
        <div>
          <button type="button" aria-expanded={detalhes} onClick={() => setDetalhes((v) => !v)} className="flex items-center gap-1 text-sm font-medium text-primary">
            <ChevronDown className={cn("size-4 transition-transform", detalhes && "rotate-180")} />
            {detalhes ? "Esconder entregas" : "Ver entregas"}
          </button>
          {detalhes && (
            <ul className="mt-2 flex max-h-72 flex-col divide-y overflow-y-auto rounded-xl ring-1 ring-foreground/10">
              {minhas.map((x) => (
                <li key={`${x.tipo}-${x.id}`} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="w-11 shrink-0 text-xs text-muted-foreground tabular-nums">{dataCurta(x.data)}</span>
                  <span className="min-w-0 flex-1 truncate">{x.descricao}</span>
                  <span className="tabular-nums">{formatarMoeda(x.valor)}</span>
                  <span className={cn("size-2 shrink-0 rounded-full", x.acertoId ? "bg-success" : "bg-highlight")} title={x.acertoId ? "Pago" : "Pendente"} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-auto flex gap-2">
        <Button className="flex-1" disabled={s.saldo <= 0} onClick={onFechar}>
          <HandCoins data-icon="inline-start" />
          Fechar acerto
        </Button>
        <Button
          variant="outline"
          disabled={gerando}
          onClick={async () => {
            setGerando(true);
            await onPdf();
            setGerando(false);
          }}
        >
          {gerando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <FileDown data-icon="inline-start" />}
          PDF
        </Button>
      </div>
    </article>
  );
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={cn("rounded-xl px-3 py-2", destaque ? "bg-highlight-soft" : "bg-muted/60")}>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="truncate font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

function LinhaAcerto({ a, nome }: { a: Acerto; nome: string }) {
  const [desfazendo, iniciar] = useTransition();
  function desfazer() {
    notificar.confirmar({
      id: `acerto-${a.id}`,
      mensagem: `Desfazer o acerto de ${formatarMoeda(a.valor)}?`,
      descricao: "As entregas voltam a ficar pendentes para o entregador.",
      confirmar: "Desfazer",
      aoConfirmar: () =>
        iniciar(async () => {
          const r = await excluirAcerto(a.id);
          if (r.ok) notificar.sucesso("Acerto desfeito", nome);
          else notificar.erro("Não foi possível desfazer", r.mensagem);
        }),
    });
  }
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{nome}</p>
        <p className="truncate text-xs text-muted-foreground">
          {dataBr(a.inicio)} a {dataBr(a.fim)} · {plural(a.entregas, "entrega", "entregas")}
          {a.diarias ? ` · ${plural(a.diarias, "diária", "diárias")}` : ""} · fechado em {dataBr(diaBrasilia(a.criadoEm))}
        </p>
      </div>
      <span className="text-sm font-semibold tabular-nums">{formatarMoeda(a.valor)}</span>
      <button type="button" aria-label="Desfazer acerto" title="Desfazer acerto" disabled={desfazendo} onClick={desfazer} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40">
        <RotateCcw className="size-4" />
      </button>
    </li>
  );
}
