"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  ChefHat,
  CircleCheck,
  MapPin,
  MapPinOff,
  Package,
  Search,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { BannerCadastro, CampoModal, VazioCadastro } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatarMoeda } from "@/lib/numero-br";
import { compararNome, normalizar, plural } from "@/lib/texto";

import { ModalTransferir } from "../_comum/modais";
import { Paginacao, POR_PAGINA } from "../_comum/pecas";
import { dataBr, formatarQtd, nomeUnidade, unidadeCurta, type Posicao } from "../_comum/tipos";
import { ORIGENS, saldoNa, type ItemPosicionado, type Origem } from "../posicoes/tipos";

import type { Transferencia } from "./tipos";

const ICONE: Record<Origem, LucideIcon> = { insumo: Package, produto: ShoppingBag, preparacao: ChefHat };
const ROTULO = Object.fromEntries(ORIGENS.map((o) => [o.valor, o.rotulo])) as Record<Origem, string>;
const COR = Object.fromEntries(ORIGENS.map((o) => [o.valor, o.cor])) as Record<Origem, string>;

const ordens = {
  recentes: "Mais recentes",
  antigas: "Mais antigas",
  "maior-valor": "Maior valor",
  nome: "Item (A–Z)",
};
type Ordem = keyof typeof ordens;

/** "" = todas; "sem" = sem posição; senão o id da posição. */
type FiltroLugar = string;

type Modal =
  | { tipo: "nova"; origem: Origem | null; chave: string | null }
  | { tipo: "mover"; origem: Origem; chave: string }
  | null;

const dataHora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** Dia ("AAAA-MM-DD") de um instante, no horário de Brasília. */
const diaBr = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export function TelaTransferencias({
  transferencias,
  posicoes: posicoesServidor,
  itens,
}: {
  transferencias: Transferencia[];
  posicoes: Posicao[];
  itens: ItemPosicionado[];
}) {
  const [busca, setBuscaEstado] = useState("");
  const [ordem, setOrdemEstado] = useState<Ordem>("recentes");
  const [tipo, setTipoEstado] = useState<Origem | "">("");
  const [de, setDeEstado] = useState<FiltroLugar>("");
  const [para, setParaEstado] = useState<FiltroLugar>("");
  const [pagina, setPagina] = useState(1);
  const topoLista = useRef<HTMLElement>(null);
  // Mudar a busca, a ordem ou os filtros volta para a primeira página.
  const comPagina1 =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPagina(1);
    };
  const setBusca = comPagina1(setBuscaEstado);
  const setOrdem = comPagina1(setOrdemEstado);
  const setTipo = comPagina1(setTipoEstado);
  const setDe = comPagina1(setDeEstado);
  const setPara = comPagina1(setParaEstado);

  const [modal, setModal] = useState<Modal>(null);
  const [criadas, setCriadas] = useState<Posicao[]>([]);
  const posicoes = [
    ...posicoesServidor,
    ...criadas.filter((c) => !posicoesServidor.some((p) => p.id === c.id)),
  ].sort(compararNome);
  const onPosicaoCriada = (p: Posicao) => setCriadas((c) => [...c, p]);
  const nomePos = new Map(posicoes.map((p) => [p.id, p.nome]));
  const lugar = (id: string | null) => (id ? (nomePos.get(id) ?? "Posição excluída") : "Sem posição");

  // O Next esconde a página ao navegar (Activity) em vez de desmontar: fecha os modais.
  useLayoutEffect(() => () => setModal(null), []);

  const bate = (filtro: FiltroLugar, id: string | null) =>
    !filtro || (filtro === "sem" ? id === null : id === filtro);
  const termo = normalizar(busca);
  const visiveis = transferencias
    .filter((t) => !tipo || t.origem === tipo)
    .filter((t) => bate(de, t.origemId) && bate(para, t.destinoId))
    .filter((t) => !termo || normalizar(t.nome).includes(termo))
    .sort((a, b) => {
      switch (ordem) {
        case "recentes":
          return b.criadoEm.localeCompare(a.criadoEm);
        case "antigas":
          return a.criadoEm.localeCompare(b.criadoEm);
        case "maior-valor":
          return b.valor - a.valor;
        case "nome":
          return compararNome(a, b);
      }
    });
  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const daPagina = visiveis.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  function irPara(p: number) {
    setPagina(p);
    topoLista.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const ultima = transferencias.reduce<Transferencia | null>(
    (m, t) => (!m || t.criadoEm > m.criadoEm ? t : m),
    null,
  );
  const itemMover = modal?.tipo === "mover" ? itens.find((i) => i.chave === modal.chave) : undefined;
  const filtrando = Boolean(termo || tipo || de || para);

  const opcoesLugar = (rotuloTodas: string) => (
    <>
      <option value="">{rotuloTodas}</option>
      <option value="sem">Sem posição</option>
      {posicoes.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nome}
        </option>
      ))}
    </>
  );
  const classeSelect =
    "h-11 border-white/15 bg-white/10 text-primary-foreground [&>option]:text-foreground";

  return (
    <>
      <BannerCadastro
        titulo="Transferências"
        descricao="Histórico do que mudou de lugar no estoque: de qual posição saiu, para onde foi e quando."
        icone={ArrowLeftRight}
        resumo={[
          { texto: plural(transferencias.length, "transferência", "transferências"), icone: ArrowLeftRight },
          { texto: plural(posicoes.length, "posição", "posições"), icone: MapPin },
          {
            texto: ultima ? `Última: ${dataHora(ultima.criadoEm)}` : "Nenhuma transferência ainda",
            icone: CalendarClock,
          },
        ]}
        abas={
          <div className="grid gap-2 sm:grid-cols-3">
            <label>
              <span className="sr-only">Tipo de item</span>
              <SelectNativo value={tipo} onChange={(e) => setTipo(e.target.value as Origem | "")} className={classeSelect}>
                <option value="">Todos os tipos</option>
                {ORIGENS.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.plural}
                  </option>
                ))}
              </SelectNativo>
            </label>
            <label>
              <span className="sr-only">Origem</span>
              <SelectNativo value={de} onChange={(e) => setDe(e.target.value)} className={classeSelect}>
                {opcoesLugar("Todas as origens")}
              </SelectNativo>
            </label>
            <label>
              <span className="sr-only">Destino</span>
              <SelectNativo value={para} onChange={(e) => setPara(e.target.value)} className={classeSelect}>
                {opcoesLugar("Todos os destinos")}
              </SelectNativo>
            </label>
          </div>
        }
        busca={busca}
        onBusca={setBusca}
        placeholderBusca="Buscar item..."
        ordens={ordens}
        ordem={ordem}
        onOrdem={setOrdem}
        onNovo={() => setModal({ tipo: "nova", origem: null, chave: null })}
      />

      <section ref={topoLista} className="flex scroll-mt-20 flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <ArrowLeftRight className="size-4 text-highlight-strong" />
            Histórico de transferências
          </h2>
          <p className="text-sm text-muted-foreground">
            {visiveis.length === transferencias.length
              ? plural(transferencias.length, "transferência", "transferências")
              : `${visiveis.length} de ${transferencias.length}`}
          </p>
        </div>

        {!visiveis.length ? (
          filtrando ? (
            <VazioCadastro
              icone={ArrowLeftRight}
              busca={termo ? busca : undefined}
              textoVazio="Nenhuma transferência com esses filtros."
              dicaVazia="Mude o tipo, a origem ou o destino para ver as demais."
              rotuloNovo="Limpar filtros"
              onLimpar={() => setBusca("")}
              onNovo={() => {
                setBusca("");
                setTipo("");
                setDe("");
                setPara("");
              }}
            />
          ) : (
            <VazioCadastro
              icone={ArrowLeftRight}
              textoVazio="Nenhuma transferência ainda."
              dicaVazia="Quando você mover um item de uma posição para outra, ela aparece aqui."
              rotuloNovo="Fazer a primeira transferência"
              onLimpar={() => {}}
              onNovo={() => setModal({ tipo: "nova", origem: null, chave: null })}
            />
          )
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
            {daPagina.map((t) => {
              const Icone = ICONE[t.origem];
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap">
                  <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <ArrowLeftRight className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" title={t.nome}>
                      {t.nome}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <span className={cn("size-2 rounded-full", COR[t.origem])} />
                        <Icone className="size-3" />
                        {ROTULO[t.origem]}
                      </span>
                      <span>·</span>
                      <span>
                        {diaBr(t.criadoEm) === t.data
                          ? dataHora(t.criadoEm)
                          : `${dataBr(t.data)} (registrada em ${dataHora(t.criadoEm)})`}
                      </span>
                      {t.responsaveis.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{t.responsaveis.join(", ")}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <p className="flex min-w-0 basis-full items-center gap-1.5 text-sm sm:basis-auto">
                    <span className="inline-flex min-w-0 items-center gap-1 truncate rounded-md bg-muted px-2 py-1 text-xs">
                      {t.origemId ? <MapPin className="size-3 shrink-0" /> : <MapPinOff className="size-3 shrink-0" />}
                      <span className="truncate">{lugar(t.origemId)}</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="inline-flex min-w-0 items-center gap-1 truncate rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                      <MapPin className="size-3 shrink-0" />
                      <span className="truncate">{lugar(t.destinoId)}</span>
                    </span>
                  </p>
                  <div className="ml-auto shrink-0 text-right">
                    <p className="font-semibold tabular-nums">
                      {formatarQtd(t.quantidade)} {unidadeCurta(t.unidade)}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">{formatarMoeda(t.valor)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {totalPaginas > 1 && (
          <Paginacao
            pagina={paginaAtual}
            total={totalPaginas}
            inicio={(paginaAtual - 1) * POR_PAGINA + 1}
            fim={Math.min(paginaAtual * POR_PAGINA, visiveis.length)}
            itens={visiveis.length}
            onPagina={irPara}
          />
        )}
      </section>

      {modal?.tipo === "nova" && (
        <ModalNovaTransferencia
          itens={itens}
          origem={modal.origem}
          chave={modal.chave}
          onEscolha={(origem, chave) => setModal({ tipo: "nova", origem, chave })}
          onContinuar={(origem, chave) => setModal({ tipo: "mover", origem, chave })}
          onFechar={() => setModal(null)}
        />
      )}
      {modal?.tipo === "mover" && itemMover && (
        <ModalTransferir
          item={itemMover}
          origemInicial={saldoNa(itemMover, null) > 0 ? null : undefined}
          posicoes={posicoes}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal({ tipo: "nova", origem: modal.origem, chave: modal.chave })}
          onConcluido={(titulo, descricao) => {
            setModal(null);
            notificar.sucesso(titulo, `${itemMover.nome}: ${descricao}`);
          }}
        />
      )}
    </>
  );
}

/** Primeiro passo: escolher o tipo e o item (só itens com saldo). */
function ModalNovaTransferencia({
  itens,
  origem,
  chave,
  onEscolha,
  onContinuar,
  onFechar,
}: {
  itens: ItemPosicionado[];
  origem: Origem | null;
  chave: string | null;
  onEscolha: (origem: Origem | null, chave: string | null) => void;
  onContinuar: (origem: Origem, chave: string) => void;
  onFechar: () => void;
}) {
  const [busca, setBusca] = useState("");
  const termo = normalizar(busca);
  const doTipo = origem ? itens.filter((i) => i.origem === origem).sort(compararNome) : [];
  const lista = doTipo.filter((i) => !termo || [i.nome, i.categoria].some((t) => normalizar(t).includes(termo)));
  const escolhido = itens.find((i) => i.chave === chave);
  const semPosicao = escolhido ? saldoNa(escolhido, null) : 0;
  const tudoSemPosicao = escolhido && semPosicao >= escolhido.cadastro.quantidade - 1e-9;
  const rotulo = origem ? ROTULO[origem].toLowerCase() : "";

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <ModalCabecalho
          tipo="editar"
          icone={ArrowLeftRight}
          titulo="Nova transferência"
          descricao="Escolha o item que vai mudar de lugar."
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (origem && escolhido) onContinuar(origem, escolhido.chave);
          }}
        >
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Tipo de item *</legend>
              <div className="grid grid-cols-3 gap-2">
                {ORIGENS.map((o) => {
                  const Icone = ICONE[o.valor];
                  const ativo = origem === o.valor;
                  const n = itens.filter((i) => i.origem === o.valor).length;
                  return (
                    <button
                      key={o.valor}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => {
                        setBusca("");
                        onEscolha(o.valor, null);
                      }}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        ativo
                          ? "border-primary bg-primary-soft text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icone className="size-5" />
                      {o.rotulo}
                      <span className="text-[11px] font-normal tabular-nums">
                        {plural(n, "com saldo", "com saldo")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {origem && !escolhido && (
              <CampoModal id="transf-busca" rotulo={`Escolha o ${rotulo} *`}>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="transf-busca"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder={`Buscar ${rotulo}...`}
                    className="pl-9"
                    autoFocus
                  />
                </div>
                {lista.length ? (
                  <ul className="flex max-h-64 flex-col divide-y overflow-y-auto rounded-xl border">
                    {lista.map((i) => {
                      const sem = saldoNa(i, null);
                      return (
                        <li key={i.chave}>
                          <button
                            type="button"
                            onClick={() => onEscolha(origem, i.chave)}
                            className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{i.nome}</p>
                              <p className="text-xs text-muted-foreground">
                                {i.categoria}
                                {sem > 0 && (
                                  <span className="ml-1.5 font-semibold text-amber-700">
                                    · {formatarQtd(sem)} sem posição
                                  </span>
                                )}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-semibold text-success tabular-nums">
                              {formatarQtd(i.cadastro.quantidade)} {nomeUnidade(i.unidade, i.cadastro.quantidade)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                    {doTipo.length
                      ? "Nenhum item encontrado."
                      : `Nenhum ${rotulo} com saldo no estoque. Só dá para transferir o que está guardado.`}
                  </p>
                )}
              </CampoModal>
            )}

            {origem && escolhido && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 rounded-xl border p-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    {(() => {
                      const Icone = ICONE[origem];
                      return <Icone className="size-5" />;
                    })()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{escolhido.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {ROTULO[origem]} · {formatarQtd(escolhido.cadastro.quantidade)}{" "}
                      {nomeUnidade(escolhido.unidade, escolhido.cadastro.quantidade)}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onEscolha(origem, null)}>
                    Trocar
                  </Button>
                </div>
                {semPosicao > 0 && (
                  <p className="flex gap-2 rounded-xl border border-highlight/40 bg-highlight-soft/60 p-3 text-xs">
                    <MapPinOff className="mt-px size-4 shrink-0 text-highlight-strong" />
                    {tudoSemPosicao
                      ? `${escolhido.nome} ainda não está organizado. No próximo passo, escolha a posição onde ele fica guardado.`
                      : `${formatarQtd(semPosicao)} ${unidadeCurta(escolhido.unidade)} estão sem posição. No próximo passo, dá para organizá-los ou mover o que já está guardado.`}
                  </p>
                )}
                {!tudoSemPosicao && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CircleCheck className="size-3.5 text-success" />
                    No próximo passo você escolhe a origem, o destino e a quantidade.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
            <DialogClose render={<Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" size="lg" disabled={!escolhido} className="h-11 sm:flex-1">
              {tudoSemPosicao ? "Organizar" : "Continuar"}
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
