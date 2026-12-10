"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Boxes,
  CircleCheck,
  Download,
  Eye,
  LoaderCircle,
  MapPin,
  MapPinOff,
  Pencil,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { cn } from "cn";

import {
  BannerCadastro,
  CampoModal,
  ModalExcluir,
  ModalFormulario,
  VazioCadastro,
} from "@/components/cadastro";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatarMoeda } from "@/lib/numero-br";
import { compararNome, normalizar, plural } from "@/lib/texto";

import { criarPosicao, excluirPosicao, renomearPosicao } from "../_comum/actions";
import { ModalTransferir } from "../_comum/modais";
import { formatarQtd, nomeUnidade, type Posicao } from "../_comum/tipos";

import {
  itensNa,
  ORIGENS,
  saldoNa,
  temSemPosicao,
  valorNa,
  type ItemPosicionado,
  type Origem,
} from "./tipos";

const ordens = {
  "nome-asc": "Nome (A–Z)",
  "nome-desc": "Nome (Z–A)",
  "mais-itens": "Mais itens",
  "maior-valor": "Maior valor guardado",
};
type Ordem = keyof typeof ordens;

type Modal =
  | { tipo: "nova" }
  | { tipo: "editar" | "excluir" | "itens"; posicaoId: string }
  | { tipo: "sem-posicao" }
  | { tipo: "mover"; chave: string; origem: string | null; voltar: Modal }
  | null;

export function TelaPosicoes({
  posicoes: posicoesServidor,
  itens,
}: {
  posicoes: Posicao[];
  itens: ItemPosicionado[];
}) {
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("nome-asc");
  const [modal, setModal] = useState<Modal>(null);
  const [baixando, iniciarBaixa] = useTransition();
  // Posições criadas no modal de mover aparecem na hora (o refresh traz a lista nova depois).
  const [criadas, setCriadas] = useState<Posicao[]>([]);
  const posicoes = [
    ...posicoesServidor,
    ...criadas.filter((c) => !posicoesServidor.some((p) => p.id === c.id)),
  ].sort(compararNome);
  const onPosicaoCriada = (p: Posicao) => setCriadas((c) => [...c, p]);

  // O Next esconde a página ao navegar (Activity) em vez de desmontar: fecha os modais.
  useLayoutEffect(() => () => setModal(null), []);

  const semPosicao = itens.filter(temSemPosicao);
  const organizados = itens.length - semPosicao.length;
  const resumoDe = (p: Posicao) => {
    const aqui = itensNa(itens, p);
    return {
      itens: aqui,
      valor: aqui.reduce((s, i) => s + valorNa(i, p.id), 0),
      porOrigem: ORIGENS.map((o) => ({ ...o, n: aqui.filter((i) => i.origem === o.valor).length })),
    };
  };

  const termo = normalizar(busca);
  const visiveis = posicoes
    .filter((p) => !termo || normalizar(p.nome).includes(termo))
    .map((p) => ({ p, r: resumoDe(p) }))
    .sort((a, b) => {
      switch (ordem) {
        case "nome-asc":
          return compararNome(a.p, b.p);
        case "nome-desc":
          return compararNome(b.p, a.p);
        case "mais-itens":
          return b.r.itens.length - a.r.itens.length || compararNome(a.p, b.p);
        case "maior-valor":
          return b.r.valor - a.r.valor || compararNome(a.p, b.p);
      }
    });

  const daModal = modal && "posicaoId" in modal ? posicoes.find((p) => p.id === modal.posicaoId) : undefined;
  const itemMover = modal?.tipo === "mover" ? itens.find((i) => i.chave === modal.chave) : undefined;

  function concluir(titulo: string, descricao: string) {
    setModal(null);
    notificar.sucesso(titulo, descricao);
  }

  function baixarRelatorio() {
    iniciarBaixa(async () => {
      try {
        const { baixarRelatorioPosicoes } = await import("./relatorio");
        await baixarRelatorioPosicoes(posicoes, itens);
      } catch {
        notificar.erro("Não foi possível gerar o relatório", "Tente novamente.");
      }
    });
  }

  return (
    <>
      <BannerCadastro
        titulo="Posições de estoque"
        descricao="Os lugares onde você guarda insumos, preparações e produtos: geladeira, freezer, despensa, prateleira."
        icone={MapPin}
        resumo={[
          { texto: plural(posicoes.length, "posição", "posições"), icone: MapPin },
          { texto: plural(itens.length, "item em estoque", "itens em estoque"), icone: Boxes },
          { texto: plural(organizados, "organizado", "organizados"), icone: CircleCheck },
          ...(semPosicao.length
            ? [{ texto: `${semPosicao.length} sem posição`, icone: TriangleAlert }]
            : []),
        ]}
        filtros={
          <Button
            variant="outline"
            size="lg"
            onClick={baixarRelatorio}
            disabled={baixando || !itens.length}
            className="h-11 flex-1 border-white/15 bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-primary-foreground sm:flex-none"
          >
            {baixando ? (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            ) : (
              <Download data-icon="inline-start" />
            )}
            Relatório
          </Button>
        }
        busca={busca}
        onBusca={setBusca}
        placeholderBusca="Buscar posição..."
        ordens={ordens}
        ordem={ordem}
        onOrdem={setOrdem}
        onNovo={() => setModal({ tipo: "nova" })}
      />

      {semPosicao.length > 0 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-highlight/40 bg-highlight-soft/60 p-5 sm:flex-row sm:items-center">
          <span className="relative flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <MapPinOff className="size-6" />
            <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-white tabular-nums">
              {semPosicao.length}
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Itens sem posição</h2>
            <p className="text-sm text-muted-foreground">
              {plural(semPosicao.length, "item tem", "itens têm")} saldo guardado sem lugar definido.
              Escolha uma posição para saber onde encontrar cada um.
            </p>
          </div>
          <Button variant="highlight" size="lg" className="h-11" onClick={() => setModal({ tipo: "sem-posicao" })}>
            <Eye data-icon="inline-start" />
            Ver itens
          </Button>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 font-semibold">
              <MapPin className="size-4 text-highlight-strong" />
              Posições cadastradas
            </h2>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda">
              {ORIGENS.map((o) => (
                <li key={o.valor} className="flex items-center gap-1.5">
                  <span className={cn("size-2.5 rounded-full", o.cor)} />
                  {o.plural} ({itens.filter((i) => i.origem === o.valor).length})
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-muted-foreground">
            {visiveis.length === posicoes.length
              ? plural(posicoes.length, "posição", "posições")
              : `${visiveis.length} de ${posicoes.length}`}
          </p>
        </div>

        {!visiveis.length ? (
          <VazioCadastro
            icone={MapPin}
            busca={termo ? busca : undefined}
            textoVazio="Nenhuma posição cadastrada ainda."
            dicaVazia="Crie posições como Geladeira, Freezer ou Despensa e escolha onde cada lote fica."
            rotuloNovo="Nova posição"
            onLimpar={() => setBusca("")}
            onNovo={() => setModal({ tipo: "nova" })}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visiveis.map(({ p, r }) => (
              <CardPosicao
                key={p.id}
                posicao={p}
                resumo={r}
                onItens={() => setModal({ tipo: "itens", posicaoId: p.id })}
                onEditar={() => setModal({ tipo: "editar", posicaoId: p.id })}
                onExcluir={() => setModal({ tipo: "excluir", posicaoId: p.id })}
              />
            ))}
          </ul>
        )}
      </section>

      {(modal?.tipo === "nova" || (modal?.tipo === "editar" && daModal)) && (
        <ModalNomePosicao
          posicao={modal.tipo === "editar" ? daModal : undefined}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "excluir" && daModal && (
        <ModalExcluir
          item="posição"
          genero="f"
          nome={daModal.nome}
          consequencia="Os itens guardados nela não são apagados: ficam sem posição, para você reorganizar."
          detalhes={[
            { rotulo: "Itens nesta posição", valor: String(itensNa(itens, daModal).length) },
            { rotulo: "Valor guardado", valor: formatarMoeda(resumoDe(daModal).valor) },
          ]}
          excluir={() => excluirPosicao(daModal.id)}
          onFechar={() => setModal(null)}
          onConcluido={concluir}
        />
      )}
      {modal?.tipo === "itens" && daModal && (
        <ModalListaItens
          titulo={daModal.nome}
          descricao={plural(itensNa(itens, daModal).length, "item guardado aqui", "itens guardados aqui")}
          tipo="editar"
          posicaoId={daModal.id}
          itens={itensNa(itens, daModal)}
          rotuloAcao="Mover"
          onMover={(i) => setModal({ tipo: "mover", chave: i.chave, origem: daModal.id, voltar: modal })}
          onFechar={() => setModal(null)}
        />
      )}
      {modal?.tipo === "sem-posicao" && (
        <ModalListaItens
          titulo="Itens sem posição"
          descricao={plural(semPosicao.length, "item precisa de um lugar", "itens precisam de um lugar")}
          tipo="novo"
          posicaoId={null}
          itens={semPosicao}
          rotuloAcao="Organizar"
          onMover={(i) => setModal({ tipo: "mover", chave: i.chave, origem: null, voltar: modal })}
          onFechar={() => setModal(null)}
        />
      )}
      {modal?.tipo === "mover" && itemMover && (
        <ModalTransferir
          item={itemMover}
          origemInicial={modal.origem}
          posicoes={posicoes}
          onPosicaoCriada={onPosicaoCriada}
          onFechar={() => setModal(modal.voltar)}
          onConcluido={concluir}
        />
      )}
    </>
  );
}

function CardPosicao({
  posicao,
  resumo,
  onItens,
  onEditar,
  onExcluir,
}: {
  posicao: Posicao;
  resumo: { itens: ItemPosicionado[]; valor: number; porOrigem: ((typeof ORIGENS)[number] & { n: number })[] };
  onItens: () => void;
  onEditar: () => void;
  onExcluir: () => void;
}) {
  const total = resumo.itens.length;
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10 transition-shadow hover:shadow-md">
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-strong">
            <MapPin className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold" title={posicao.nome}>
              {posicao.nome}
            </h3>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <Boxes className="size-3.5" />
              {plural(total, "item", "itens")}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon-sm" onClick={onEditar} aria-label={`Editar ${posicao.nome}`} title="Editar">
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onExcluir}
              aria-label={`Excluir ${posicao.nome}`}
              title="Excluir"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </div>
        </div>

        <div className="mt-auto flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
            <span>Composição</span>
            <span className="font-semibold text-foreground tabular-nums">{formatarMoeda(resumo.valor)}</span>
          </div>
          {total ? (
            <>
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                {resumo.porOrigem
                  .filter((o) => o.n)
                  .map((o) => (
                    <span key={o.valor} className={cn("h-full first:rounded-l-full last:rounded-r-full", o.cor)} style={{ width: `${(o.n / total) * 100}%` }} />
                  ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {resumo.porOrigem
                  .filter((o) => o.n)
                  .map((o) => `${o.n} ${(o.n === 1 ? o.rotulo : o.plural).toLowerCase()}`)
                  .join(" · ")}
              </p>
            </>
          ) : (
            <>
              <div className="h-2 rounded-full bg-muted" />
              <p className="text-xs text-muted-foreground">Vazia</p>
            </>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onItens}
        disabled={!total}
        className="border-t py-2 text-xs font-semibold transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:pointer-events-none disabled:text-muted-foreground"
      >
        Ver itens
      </button>
    </li>
  );
}

/** Lista de itens (de uma posição ou sem posição), com abas por estoque. */
function ModalListaItens({
  titulo,
  descricao,
  tipo,
  posicaoId,
  itens,
  rotuloAcao,
  onMover,
  onFechar,
}: {
  titulo: string;
  descricao: string;
  tipo: "novo" | "editar";
  posicaoId: string | null;
  itens: ItemPosicionado[];
  rotuloAcao: string;
  onMover: (i: ItemPosicionado) => void;
  onFechar: () => void;
}) {
  const abas = ORIGENS.map((o) => ({ ...o, itens: itens.filter((i) => i.origem === o.valor).sort(compararNome) }));
  const [aba, setAba] = useState<Origem>(abas.find((a) => a.itens.length)?.valor ?? "insumo");
  const atual = abas.find((a) => a.valor === aba)!;
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <ModalCabecalho tipo={tipo} icone={posicaoId ? MapPin : MapPinOff} titulo={titulo} descricao={descricao} />
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div role="tablist" aria-label="Estoque" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
            {abas.map((a) => (
              <button
                key={a.valor}
                type="button"
                role="tab"
                aria-selected={aba === a.valor}
                onClick={() => setAba(a.valor)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm",
                  aba === a.valor ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("size-2 rounded-full", a.cor)} />
                {a.plural} ({a.itens.length})
              </button>
            ))}
          </div>
          {atual.itens.length ? (
            <ul className="flex flex-col divide-y rounded-xl border">
              {atual.itens.map((i) => {
                const qtd = saldoNa(i, posicaoId);
                return (
                  <li key={i.chave} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" title={i.nome}>
                        {i.nome}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatarQtd(qtd)} {nomeUnidade(i.unidade, qtd)} · {i.categoria}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={() => onMover(i)}>
                      <ArrowLeftRight data-icon="inline-start" />
                      {rotuloAcao}
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
              Nenhum item de {atual.plural.toLowerCase()} aqui.
            </p>
          )}
          <Link
            href={atual.href}
            className="inline-flex w-fit items-center gap-0.5 text-xs font-semibold text-amber-700 hover:underline"
          >
            Abrir o Estoque de {atual.plural.toLowerCase()}
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
        <div className="sticky bottom-0 z-10 flex border-t bg-muted px-5 py-4 sm:px-6">
          <DialogClose render={<Button type="button" variant="outline" size="lg" className="h-11 flex-1" />}>
            Fechar
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ModalNomePosicao({
  posicao,
  onFechar,
  onConcluido,
}: {
  posicao?: Posicao;
  onFechar: () => void;
  onConcluido: (titulo: string, descricao: string) => void;
}) {
  const [nome, setNome] = useState(posicao?.nome ?? "");
  const [erro, setErro] = useState<string>();
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function enviar() {
    const limpo = nome.trim();
    if (!limpo) return setErro("Informe o nome da posição.");
    if (posicao && limpo === posicao.nome) return onFechar();
    iniciar(async () => {
      const r = posicao ? await renomearPosicao(posicao.id, limpo) : await criarPosicao(limpo);
      if (!r.ok) {
        setErro(r.erros?.nome ?? (r.mensagem.includes("nome") ? r.mensagem : undefined));
        setErroGeral(r.mensagem);
        return;
      }
      onConcluido(posicao ? "Posição atualizada" : "Posição criada", limpo);
    });
  }

  return (
    <ModalFormulario
      editando={Boolean(posicao)}
      item="posição"
      genero="f"
      subtitulo={posicao?.nome}
      descricaoNovo="Crie um lugar para guardar seus itens."
      salvando={salvando}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CampoModal id="posicao-nome" rotulo="Nome da posição *" erro={erro}>
        <Input
          id="posicao-nome"
          value={nome}
          maxLength={50}
          autoFocus
          onChange={(e) => {
            setNome(e.target.value);
            setErro(undefined);
          }}
          placeholder="Ex.: Prateleira A, Geladeira 1, Depósito"
          aria-invalid={Boolean(erro)}
        />
      </CampoModal>
    </ModalFormulario>
  );
}
