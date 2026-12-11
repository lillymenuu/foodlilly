"use client";

import { useLayoutEffect, useMemo, useState, useTransition } from "react";
import { Check, CircleAlert, Import, Package, Pencil, Plus, Printer, Search, Tag, Trash } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalExcluir } from "@/components/cadastro";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CONSERVACAO, ORDEM_CONSERVACAO, separarHoras, textoPrazo, type Conservacao } from "@/lib/etiquetas";
import { normalizar, plural } from "@/lib/texto";

import { ModalBase } from "../_comum/modais";

import { ICONE_CONSERVACAO } from "./aba-nova";
import { excluirProduto, importarFichas, salvarProduto } from "./actions";
import { ROTULO_FICHA, semPrazo, type DadosEtiquetas, type ProdutoEtiqueta, type TipoFicha } from "./tipos";

type Modal = { tipo: "novo" } | { tipo: "editar"; p: ProdutoEtiqueta } | { tipo: "excluir"; p: ProdutoEtiqueta } | { tipo: "importar" };

export function AbaProdutos({ dados, onUsar }: { dados: DadosEtiquetas; onUsar: (id: string) => void }) {
  const { produtos, fichas } = dados;
  const [busca, setBusca] = useState("");
  const [soPendentes, setSoPendentes] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  useLayoutEffect(() => () => setModal(null), []);

  const pendentes = produtos.filter(semPrazo).length;
  const lista = useMemo(() => {
    const termo = normalizar(busca);
    return produtos.filter(
      (p) => (!termo || normalizar(p.nome).includes(termo)) && (!soPendentes || semPrazo(p)),
    );
  }, [busca, soPendentes, produtos]);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto..."
            aria-label="Buscar produto"
            className="h-10 pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" className="h-10" onClick={() => setModal({ tipo: "importar" })}>
            <Import data-icon="inline-start" />
            Importar
          </Button>
          <Button variant="highlight" size="lg" className="h-10" onClick={() => setModal({ tipo: "novo" })}>
            <Plus data-icon="inline-start" />
            Novo produto
          </Button>
        </div>
      </section>

      {pendentes > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-highlight/40 bg-highlight-soft/50 p-4 text-sm sm:flex-row sm:items-center">
          <CircleAlert className="size-5 shrink-0 text-highlight" />
          <p className="flex-1">
            <strong>{plural(pendentes, "produto", "produtos")}</strong> sem prazo para a conservação mais comum. Sem ele,
            a validade precisa ser digitada a cada etiqueta.
          </p>
          <Button variant="outline" className="h-9 bg-card" onClick={() => setSoPendentes((v) => !v)}>
            {soPendentes ? "Mostrar todos" : "Ver só esses"}
          </Button>
        </section>
      )}

      {!produtos.length ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Tag className="size-6" />
          </span>
          <h2 className="font-semibold">Cadastre os produtos que recebem etiqueta</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Traga as receitas e produtos do Precificar ou cadastre à parte, com o prazo de validade em cada
            conservação.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={() => setModal({ tipo: "importar" })}>
              <Import data-icon="inline-start" />
              Importar do Precificar
            </Button>
            <Button variant="highlight" onClick={() => setModal({ tipo: "novo" })}>
              <Plus data-icon="inline-start" />
              Novo produto
            </Button>
          </div>
        </section>
      ) : !lista.length ? (
        <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Nenhum produto encontrado.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {lista.map((p) => (
            <CardProduto
              key={p.id}
              p={p}
              onEditar={() => setModal({ tipo: "editar", p })}
              onExcluir={() => setModal({ tipo: "excluir", p })}
              onUsar={() => onUsar(p.id)}
            />
          ))}
        </div>
      )}

      {(modal?.tipo === "novo" || modal?.tipo === "editar") && (
        <ModalProduto p={modal.tipo === "editar" ? modal.p : null} onFechar={() => setModal(null)} />
      )}
      {modal?.tipo === "excluir" && (
        <ModalExcluir
          item="produto"
          nome={modal.p.nome}
          consequencia="Ele sai da lista de etiquetas. As etiquetas já impressas continuam no histórico."
          detalhes={[
            { rotulo: "Origem", valor: modal.p.origem ? `Precificar (${ROTULO_FICHA[modal.p.origem]})` : "Cadastrado aqui" },
          ]}
          excluir={() => excluirProduto(modal.p.id)}
          onFechar={() => setModal(null)}
          onConcluido={(titulo, descricao) => {
            setModal(null);
            notificar.sucesso(titulo, descricao);
          }}
        />
      )}
      {modal?.tipo === "importar" && (
        <ModalImportar
          fichas={fichas}
          jaTem={new Set(produtos.map((p) => p.fichaId).filter((v): v is string => Boolean(v)))}
          onFechar={() => setModal(null)}
        />
      )}
    </div>
  );
}

function CardProduto({
  p,
  onEditar,
  onExcluir,
  onUsar,
}: {
  p: ProdutoEtiqueta;
  onEditar: () => void;
  onExcluir: () => void;
  onUsar: () => void;
}) {
  const Icone = ICONE_CONSERVACAO[p.conservacao];
  const pendente = semPrazo(p);
  return (
    <article
      className={cn("flex flex-col gap-3 rounded-2xl border bg-card p-4", pendente && "border-highlight/60")}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold" title={p.nome}>
            {p.nome}
          </h3>
          <p className="text-xs text-muted-foreground">
            {p.origem ? `Precificar · ${ROTULO_FICHA[p.origem]}` : "Cadastrado aqui"}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
          <Icone className="size-3.5" />
          {CONSERVACAO[p.conservacao].rotulo}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-2 text-center">
        {ORDEM_CONSERVACAO.map((c) => (
          <div key={c} className={cn("rounded-lg px-1 py-1", c === p.conservacao && "bg-card ring-1 ring-border")}>
            <dt className="text-[11px] text-muted-foreground">{CONSERVACAO[c].rotulo}</dt>
            <dd
              className={cn(
                "text-sm font-semibold tabular-nums",
                p.prazos[c] == null && "font-normal text-muted-foreground",
                p.prazos[c] == null && c === p.conservacao && "text-highlight-foreground",
              )}
            >
              {p.prazos[c] != null ? textoPrazo(p.prazos[c]!) : "—"}
            </dd>
          </div>
        ))}
      </dl>
      {pendente && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-highlight-foreground">
          <CircleAlert className="size-3.5 text-highlight" />
          Sem prazo para {CONSERVACAO[p.conservacao].rotulo.toLowerCase()}
        </p>
      )}
      <div className="mt-auto flex items-center gap-2">
        <Button variant="outline" className="h-9 flex-1" onClick={onUsar}>
          <Printer data-icon="inline-start" />
          Imprimir
        </Button>
        <Button variant="outline" size="icon" className="size-9" aria-label={`Editar ${p.nome}`} onClick={onEditar}>
          <Pencil />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="size-9 text-destructive hover:text-destructive"
          aria-label={`Excluir ${p.nome}`}
          onClick={onExcluir}
        >
          <Trash />
        </Button>
      </div>
    </article>
  );
}

type Prazo = { dias: string; horas: string };
const paraCampos = (h: number | null): Prazo => {
  const s = separarHoras(h);
  return { dias: s.dias == null ? "" : String(s.dias), horas: s.horas ? String(s.horas) : "" };
};
const paraHoras = ({ dias, horas }: Prazo) => {
  if (!dias.trim() && !horas.trim()) return null;
  const total = (Number(dias) || 0) * 24 + (Number(horas) || 0);
  return total > 0 ? total : null;
};

function ModalProduto({ p, onFechar }: { p: ProdutoEtiqueta | null; onFechar: () => void }) {
  const [nome, setNome] = useState(p?.nome ?? "");
  const [conservacao, setConservacao] = useState<Conservacao>(p?.conservacao ?? "resfriado");
  const [prazos, setPrazos] = useState<Record<Conservacao, Prazo>>({
    ambiente: paraCampos(p?.prazos.ambiente ?? null),
    resfriado: paraCampos(p?.prazos.resfriado ?? null),
    congelado: paraCampos(p?.prazos.congelado ?? null),
  });
  const [instrucao, setInstrucao] = useState(p?.instrucao ?? "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const doPrecificar = Boolean(p?.fichaId);

  function enviar() {
    iniciar(async () => {
      const r = await salvarProduto({
        id: p?.id,
        nome: doPrecificar ? undefined : nome,
        conservacao,
        prazoAmbienteH: paraHoras(prazos.ambiente),
        prazoResfriadoH: paraHoras(prazos.resfriado),
        prazoCongeladoH: paraHoras(prazos.congelado),
        instrucao,
      });
      if (r.ok) {
        notificar.sucesso(p ? "Produto atualizado" : "Produto cadastrado", nome);
        onFechar();
      } else {
        setErroGeral(r.mensagem);
        setErros(r.erros ?? {});
      }
    });
  }

  return (
    <ModalBase
      tipo={p ? "editar" : "novo"}
      icone={p ? Pencil : Package}
      titulo={p ? "Editar produto" : "Novo produto"}
      descricao="Prazo de validade em cada forma de conservação."
      rotuloAcao={p ? "Salvar" : "Cadastrar"}
      iconeAcao={Check}
      salvando={salvando}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CampoModal
        id="pr-nome"
        rotulo="Nome"
        descricao={doPrecificar ? "Vem da ficha do Precificar: para mudar, altere lá." : undefined}
        erro={erros.nome}
      >
        <Input
          id="pr-nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          disabled={doPrecificar}
          maxLength={120}
          aria-invalid={Boolean(erros.nome)}
          className="h-10"
        />
      </CampoModal>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Conservação mais comum</span>
        <p className="text-xs text-muted-foreground">Já vem escolhida ao fazer a etiqueta.</p>
        <div role="radiogroup" aria-label="Conservação mais comum" className="grid grid-cols-3 gap-2">
          {ORDEM_CONSERVACAO.map((c) => {
            const Icone = ICONE_CONSERVACAO[c];
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={conservacao === c}
                onClick={() => setConservacao(c)}
                className={cn(
                  "flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 text-xs font-medium sm:flex-row sm:gap-1.5 sm:text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  conservacao === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/60",
                )}
              >
                <Icone className="size-4" />
                {CONSERVACAO[c].rotulo}
              </button>
            );
          })}
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Prazo de validade</legend>
        <p className="mb-1 text-xs text-muted-foreground">Deixe em branco o que não se aplica.</p>
        {ORDEM_CONSERVACAO.map((c) => {
          const Icone = ICONE_CONSERVACAO[c];
          const campo = (k: keyof Prazo, max: number) => (
            <Input
              inputMode="numeric"
              aria-label={`${k === "dias" ? "Dias" : "Horas"} (${CONSERVACAO[c].rotulo})`}
              value={prazos[c][k]}
              onChange={(e) =>
                setPrazos((a) => ({ ...a, [c]: { ...a[c], [k]: e.target.value.replace(/\D/g, "").slice(0, max) } }))
              }
              className="h-10 w-16 text-center"
            />
          );
          return (
            <div
              key={c}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2",
                c === conservacao && "border-primary/50 bg-primary-soft/40",
              )}
            >
              <Icone className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 text-sm font-medium">{CONSERVACAO[c].rotulo}</span>
              {campo("dias", 3)}
              <span className="text-xs text-muted-foreground">dias</span>
              {campo("horas", 2)}
              <span className="text-xs text-muted-foreground">h</span>
            </div>
          );
        })}
        {erros.prazoAmbienteH || erros.prazoResfriadoH || erros.prazoCongeladoH ? (
          <p className="text-xs text-destructive">
            {erros.prazoAmbienteH || erros.prazoResfriadoH || erros.prazoCongeladoH}
          </p>
        ) : null}
      </fieldset>

      <CampoModal
        id="pr-instrucao"
        rotulo="Instrução de conservação (opcional)"
        descricao={`Em branco, sai a padrão: "${CONSERVACAO[conservacao].instrucao}".`}
        erro={erros.instrucao}
      >
        <Input
          id="pr-instrucao"
          value={instrucao}
          onChange={(e) => setInstrucao(e.target.value)}
          maxLength={160}
          placeholder="Ex.: Após aberto, consumir em 24 h"
          className="h-10"
        />
      </CampoModal>
    </ModalBase>
  );
}

const ABAS_IMPORTAR: TipoFicha[] = ["produto", "massa", "recheio"];
const ROTULO_ABA: Record<TipoFicha, string> = { produto: "Produtos", massa: "Massas", recheio: "Recheios" };

function ModalImportar({
  fichas,
  jaTem,
  onFechar,
}: {
  fichas: DadosEtiquetas["fichas"];
  jaTem: Set<string>;
  onFechar: () => void;
}) {
  const [aba, setAba] = useState<TipoFicha>("produto");
  const [busca, setBusca] = useState("");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [salvando, iniciar] = useTransition();

  const daAba = fichas.filter((f) => f.tipo === aba);
  const termo = normalizar(busca);
  const visiveis = daAba.filter((f) => !termo || normalizar(f.nome).includes(termo));
  const livres = visiveis.filter((f) => !jaTem.has(f.id));
  const todosMarcados = livres.length > 0 && livres.every((f) => marcados.has(f.id));

  function alternar(id: string) {
    setMarcados((a) => {
      const n = new Set(a);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function importar() {
    iniciar(async () => {
      const r = await importarFichas([...marcados]);
      if (r.ok) {
        notificar.sucesso(
          `${plural(r.importados, "item importado", "itens importados")}`,
          "Agora cadastre os prazos de validade.",
        );
        onFechar();
      } else notificar.erro("Não foi possível importar", r.mensagem);
    });
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-hidden p-0 sm:max-w-lg">
        <ModalCabecalho
          tipo="novo"
          icone={Import}
          titulo="Importar do Precificar"
          descricao="Escolha as fichas que recebem etiqueta. O nome acompanha a ficha."
        />
        <div className="flex flex-col gap-3 p-5 sm:p-6">
          <div role="tablist" aria-label="Tipo de ficha" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
            {ABAS_IMPORTAR.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={aba === t}
                onClick={() => setAba(t)}
                className={cn(
                  "rounded-lg py-1.5 text-sm font-medium transition-colors",
                  aba === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {ROTULO_ABA[t]}{" "}
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fichas.filter((f) => f.tipo === t).length}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar..."
                aria-label="Buscar ficha"
                className="h-10 pl-9"
              />
            </div>
            <Button
              variant="outline"
              className="h-10"
              disabled={!livres.length}
              onClick={() =>
                setMarcados((a) => {
                  const n = new Set(a);
                  for (const f of livres) {
                    if (todosMarcados) n.delete(f.id);
                    else n.add(f.id);
                  }
                  return n;
                })
              }
            >
              {todosMarcados ? "Desmarcar" : "Marcar todos"}
            </Button>
          </div>
          <ul className="flex max-h-[45dvh] flex-col gap-1 overflow-y-auto rounded-xl border p-1">
            {visiveis.map((f) => {
              const tem = jaTem.has(f.id);
              const marcado = marcados.has(f.id);
              return (
                <li key={f.id}>
                  <label
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                      tem ? "opacity-60" : "cursor-pointer hover:bg-muted/60",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={tem || marcado}
                      disabled={tem}
                      onChange={() => alternar(f.id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{f.nome}</span>
                      {f.categoria && <span className="block text-xs text-muted-foreground">{f.categoria}</span>}
                    </span>
                    {tem && <span className="shrink-0 text-xs text-muted-foreground">já cadastrado</span>}
                  </label>
                </li>
              );
            })}
            {!visiveis.length && (
              <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                {daAba.length ? "Nada encontrado." : `Nenhuma ficha de ${ROTULO_ABA[aba].toLowerCase()} no Precificar.`}
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
          <DialogClose render={<Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />}>
            Cancelar
          </DialogClose>
          <Button
            variant="highlight"
            size="lg"
            className="h-11 sm:flex-1"
            disabled={!marcados.size || salvando}
            onClick={importar}
          >
            <Import data-icon="inline-start" />
            {salvando ? "Importando..." : marcados.size ? `Importar (${marcados.size})` : "Importar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
