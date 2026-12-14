"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import {
  AlertTriangle,
  Bike,
  Camera,
  Clock,
  MapPin,
  MapPinned,
  MessageCircle,
  Navigation,
  PackageCheck,
  Plus,
  Trash2,
  Truck,
  Wallet,
} from "lucide-react";

import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Indicador } from "@/components/indicador";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { entregasParaAcerto, linkWaze, momentoBr, type Avulsa, type Entregador } from "../_comum/entregas";
import {
  dataBr,
  dataCurta,
  diaDaSemana,
  linkWhatsapp,
  pendenteDeEntrega,
  resumoItens,
  SITUACAO_ENTREGA,
  situacaoEntrega,
  type Encomenda,
} from "../_comum/tipos";
import { definirEntregador, excluirAvulsa } from "./actions";
import type { DadosEntregas } from "./dados";
import { ModalAvulsas, ModalComprovante, ModalRota } from "./modais";
import { FiltrosPeriodo, ordenar, Selo } from "./pecas";

type Modal =
  | { tipo: "avulsas" }
  | { tipo: "comprovante"; id: string }
  | { tipo: "rota"; dia: string; paradas: Encomenda[] }
  | null;

export function AbaEntregas({ encomendas, avulsas, entrega: ctx, fotos, hoje }: DadosEntregas) {
  const [de, setDe] = useState(hoje);
  const [ate, setAte] = useState(hoje);
  const [fEntregador, setFEntregador] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  useLayoutEffect(() => () => setModal(null), []);

  const [inicio, fim] = ordenar(de, ate);
  const doFiltro = (id: string | null) => !fEntregador || (fEntregador === "sem" ? !id : id === fEntregador);
  const lista = encomendas.filter((e) => !e.canceladaEm && e.dataEntrega >= inicio && e.dataEntrega <= fim && doFiltro(e.entregadorId));
  const avulsasPeriodo = avulsas.filter((a) => a.data >= inicio && a.data <= fim && doFiltro(a.entregadorId));
  const atrasadas = encomendas.filter((e) => pendenteDeEntrega(e) && e.dataEntrega < hoje && doFiltro(e.entregadorId));
  const porId = new Map(ctx.entregadores.map((e) => [e.id, e]));
  const bairros = new Map(ctx.bairros.map((b) => [b.id, b]));

  const qtdAvulsas = avulsasPeriodo.reduce((s, a) => s + a.quantidade, 0);
  const aEntregar = lista.filter(pendenteDeEntrega).length;
  const aAcertar = entregasParaAcerto(encomendas, avulsas, ctx, inicio, fim)
    .filter((x) => !x.acertoId && doFiltro(x.entregadorId))
    .reduce((s, x) => s + x.valor, 0);

  const grupos = (() => {
    const m = new Map<string, Encomenda[]>();
    for (const e of lista) m.set(e.dataEntrega, [...(m.get(e.dataEntrega) ?? []), e]);
    return [...m.entries()];
  })();

  const aberta = modal?.tipo === "comprovante" ? encomendas.find((e) => e.id === modal.id) : undefined;
  const entregadorFiltro = fEntregador && fEntregador !== "sem" ? (porId.get(fEntregador) ?? null) : null;

  const maisAntiga = atrasadas.reduce((m, e) => (e.dataEntrega < m ? e.dataEntrega : m), hoje);
  // Avisa só quando alguma atrasada está fora do período escolhido.
  const atrasadasFora = atrasadas.filter((e) => e.dataEntrega < inicio || e.dataEntrega > fim).length;
  function verAtrasadas() {
    setDe(maisAntiga);
    setAte(hoje);
  }

  return (
    <>
      <FiltrosPeriodo
        de={de}
        ate={ate}
        entregador={fEntregador}
        entregadores={ctx.entregadores}
        semEntregador
        onDe={setDe}
        onAte={setAte}
        onEntregador={setFEntregador}
      />

      {atrasadasFora > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl bg-destructive/8 p-4 ring-1 ring-destructive/20 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <p className="flex-1 text-sm">
            <strong>{plural(atrasadas.length, "entrega atrasada", "entregas atrasadas")}</strong>: a data já passou e ainda não foram registradas.
          </p>
          <Button variant="outline" size="sm" onClick={verAtrasadas}>
            Ver atrasadas
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Indicador
          icone={Truck}
          rotulo="Entregas no período"
          valor={String(lista.length + qtdAvulsas)}
          detalhe={`${plural(aEntregar, "a entregar", "a entregar")}${qtdAvulsas ? ` · ${qtdAvulsas} avulsas` : ""}`}
        />
        <Indicador icone={Wallet} rotulo="A acertar (sem diária)" valor={formatarMoeda(aAcertar)} detalhe="entregas feitas e ainda não pagas" />
      </div>

      <Button variant="outline" size="lg" className="h-11 self-start bg-card" onClick={() => setModal({ tipo: "avulsas" })}>
        <Plus data-icon="inline-start" />
        Lançar entregas avulsas (Consumer, iFood...)
      </Button>

      {grupos.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-6 py-12 text-center ring-1 ring-foreground/10">
          <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
            <Truck className="size-6" />
          </span>
          <p className="font-medium">Nenhuma entrega {inicio === fim ? `em ${dataBr(inicio)}` : "no período"}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            As encomendas com o tipo <strong>Entrega</strong> aparecem aqui, no dia marcado. Escolha outras datas acima.
          </p>
        </div>
      )}

      {grupos.map(([dia, doDia]) => {
        const paradas = doDia.filter((e) => pendenteDeEntrega(e) && e.endereco);
        return (
          <section key={dia} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                <span className="capitalize">{diaDaSemana(dia)}</span>, {dataCurta(dia)}
                {dia === hoje && <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">Hoje</span>}
                <span className="ml-2 font-normal text-muted-foreground">{plural(doDia.length, "entrega", "entregas")}</span>
              </h2>
              {paradas.length > 0 && (
                <Button size="sm" onClick={() => setModal({ tipo: "rota", dia, paradas: [...paradas].sort((a, b) => (a.horaEntrega ?? "99").localeCompare(b.horaEntrega ?? "99")) })}>
                  <MapPinned data-icon="inline-start" />
                  Rota do dia ({paradas.length})
                </Button>
              )}
            </div>
            <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {doDia.map((e) => (
                <CardEntrega
                  key={e.id}
                  e={e}
                  hoje={hoje}
                  entregadores={ctx.entregadores}
                  bairro={e.bairroId ? (bairros.get(e.bairroId)?.nome ?? null) : null}
                  onComprovante={() => setModal({ tipo: "comprovante", id: e.id })}
                />
              ))}
            </div>
          </section>
        );
      })}

      {avulsasPeriodo.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Entregas avulsas</h2>
          <ul className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
            {avulsasPeriodo.map((a) => (
              <LinhaAvulsa key={a.id} a={a} entregador={porId.get(a.entregadorId)} />
            ))}
          </ul>
        </section>
      )}

      {modal?.tipo === "avulsas" && <ModalAvulsas ctx={ctx} hoje={hoje} entregadorInicial={fEntregador} onFechar={() => setModal(null)} />}
      {aberta && (
        <ModalComprovante
          encomenda={aberta}
          fotos={fotos}
          entregador={aberta.entregadorId ? (porId.get(aberta.entregadorId) ?? null) : null}
          onFechar={() => setModal(null)}
        />
      )}
      {modal?.tipo === "rota" && <ModalRota dia={modal.dia} paradas={modal.paradas} ctx={ctx} entregador={entregadorFiltro} onFechar={() => setModal(null)} />}
    </>
  );
}

function CardEntrega({
  e,
  hoje,
  entregadores,
  bairro,
  onComprovante,
}: {
  e: Encomenda;
  hoje: string;
  entregadores: Entregador[];
  bairro: string | null;
  onComprovante: () => void;
}) {
  const [salvando, iniciar] = useTransition();
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const sit = situacaoEntrega(e, hoje);
  const valorAtual = escolhido ?? e.entregadorId ?? "";
  const opcoes = entregadores.filter((x) => x.ativo || x.id === e.entregadorId);
  const zap = linkWhatsapp(e.clienteWhatsapp);

  function trocar(id: string) {
    setEscolhido(id);
    iniciar(async () => {
      const r = await definirEntregador(e.id, id || null);
      if (!r.ok) notificar.erro("Entregador não alterado", r.mensagem);
      setEscolhido(null);
    });
  }

  return (
    <article className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">
            #{e.numero} {e.clienteNome ?? "Sem cliente"}
          </p>
          <p className="truncate text-xs text-muted-foreground">{resumoItens(e.itens)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Selo className={SITUACAO_ENTREGA[sit].classe}>{SITUACAO_ENTREGA[sit].rotulo}</Selo>
          {e.horaEntrega && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3.5" />
              {e.horaEntrega}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className={e.endereco ? "" : "text-muted-foreground"}>{e.endereco ?? "Sem endereço"}</p>
          <p className="text-xs text-muted-foreground">
            {[bairro, e.taxaEntrega ? `taxa ${formatarMoeda(e.taxaEntrega)}` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      {e.entregueEm && (
        <p className="flex items-center gap-1.5 rounded-lg bg-success/8 px-2.5 py-1.5 text-xs text-success">
          <PackageCheck className="size-3.5 shrink-0" />
          Entregue {momentoBr(e.entregueEm)}
          {e.recebidoPor ? ` · ${e.recebidoPor}` : ""}
          {e.comprovanteFoto && <Camera className="ml-auto size-3.5" aria-label="Com foto" />}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Bike className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <SelectNativo
            aria-label={`Entregador da encomenda #${e.numero}`}
            value={valorAtual}
            disabled={salvando || !!e.acertoId}
            onChange={(ev) => trocar(ev.target.value)}
          >
            <option value="">{opcoes.length ? "Escolher entregador" : "Cadastre um entregador"}</option>
            {opcoes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </SelectNativo>
        </div>
      </div>
      {e.acertoId && <p className="-mt-1 text-xs text-muted-foreground">Paga ao entregador num acerto.</p>}

      <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
        <Button size="sm" variant={e.entregueEm ? "outline" : "default"} onClick={onComprovante}>
          <PackageCheck data-icon="inline-start" />
          {e.entregueEm ? "Ver comprovante" : "Registrar entrega"}
        </Button>
        {e.endereco && !e.entregueEm && (
          <Button size="sm" variant="outline" render={<a href={linkWaze(e.endereco)} target="_blank" rel="noreferrer" />}>
            <Navigation data-icon="inline-start" />
            Waze
          </Button>
        )}
        {zap && (
          <Button size="sm" variant="outline" render={<a href={zap} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${e.clienteNome}`} />}>
            <MessageCircle data-icon="inline-start" />
            WhatsApp
          </Button>
        )}
      </div>
    </article>
  );
}

function LinhaAvulsa({ a, entregador }: { a: Avulsa; entregador?: Entregador }) {
  const [excluindo, iniciar] = useTransition();
  function excluir() {
    notificar.confirmar({
      id: `avulsa-${a.id}`,
      mensagem: "Excluir este lançamento?",
      descricao: `${plural(a.quantidade, "entrega", "entregas")} de ${dataBr(a.data)}`,
      confirmar: "Excluir",
      aoConfirmar: () =>
        iniciar(async () => {
          const r = await excluirAvulsa(a.id);
          if (r.ok) notificar.sucesso("Lançamento excluído");
          else notificar.erro("Não foi possível excluir", r.mensagem);
        }),
    });
  }
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Bike className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {plural(a.quantidade, "entrega", "entregas")}
          {a.canal ? ` · ${a.canal}` : ""}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {dataBr(a.data)} · {entregador?.nome ?? "—"}
          {a.porBairro?.length ? ` · ${a.porBairro.map((b) => `${b.quantidade} ${b.nome}`).join(", ")}` : ""}
        </p>
      </div>
      <span className="text-sm font-semibold tabular-nums">{formatarMoeda(a.valor)}</span>
      {a.acertoId ? (
        <Selo className="bg-success/10 text-success">Pago</Selo>
      ) : (
        <button type="button" aria-label="Excluir lançamento" disabled={excluindo} onClick={excluir} className="flex size-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-40">
          <Trash2 className="size-4" />
        </button>
      )}
    </li>
  );
}
