"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChefHat,
  CircleAlert,
  CircleCheck,
  Clock,
  ImageOff,
  Printer,
  Scale,
  Wheat,
  X,
} from "lucide-react";
import { cn } from "cn";

import { Paginacao } from "@/app/(app)/modulo-estoque/_comum/pecas";
import type { TipoFicha } from "@/app/(app)/modulo-precificacao/receitas/calculo";
import { BASE, INFO_TIPO } from "@/app/(app)/modulo-precificacao/receitas/tipos";
import { BannerCadastro, VazioCadastro } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Button } from "@/components/ui/button";
import { normalizar, plural } from "@/lib/texto";

import { ModalFichaProducao } from "./modal-ficha";
import {
  formatarNumero,
  formatarTempo,
  PENDENCIAS,
  type FichaProducao,
} from "./tipos";

/** Cards por página (o mesmo das fichas no Precificar e no Estoque). */
const POR_PAGINA = 15;

const ORDENS = {
  nome: "Nome (A–Z)",
  recentes: "Atualizadas por último",
  pendencias: "Pendências primeiro",
};
type Ordem = keyof typeof ORDENS;
type Situacao = "todas" | "completas" | "pendentes";

/** Completa para produzir: ingredientes e modo de preparo (foto e peso são extras). */
const completa = (f: FichaProducao) =>
  !f.pendencias.includes("itens") && !f.pendencias.includes("preparo");

const ABAS: TipoFicha[] = ["produto", "massa", "recheio"];

export function TelaFichasProducao({
  fichas,
  negocio,
  fotosAtivas,
}: {
  fichas: FichaProducao[];
  negocio: string;
  fotosAtivas: boolean;
}) {
  const [tipo, setTipo] = useState<TipoFicha>("produto");
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const [situacao, setSituacao] = useState<Situacao>("todas");
  const [pagina, setPagina] = useState(1);
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const [abertas, setAbertas] = useState<FichaProducao[] | null>(null);
  const topo = useRef<HTMLElement>(null);
  // Com Cache Components a página fica escondida (Activity) ao navegar: fecha o modal.
  useLayoutEffect(() => () => setAbertas(null), []);

  const doTipo = fichas.filter((f) => f.tipo === tipo);
  const termo = normalizar(busca);
  const visiveis = doTipo
    .filter(
      (f) =>
        (!termo ||
          normalizar(f.nome).includes(termo) ||
          normalizar(f.categoria ?? "").includes(termo)) &&
        (situacao === "todas" ||
          (situacao === "completas") === completa(f)),
    )
    .sort((a, b) =>
      ordem === "recentes"
        ? b.atualizadoEm.localeCompare(a.atualizadoEm)
        : ordem === "pendencias"
          ? Number(completa(a)) - Number(completa(b)) ||
            b.pendencias.length - a.pendencias.length ||
            a.nome.localeCompare(b.nome, "pt-BR")
          : a.nome.localeCompare(b.nome, "pt-BR"),
    );
  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const daPagina = visiveis.slice(
    (paginaAtual - 1) * POR_PAGINA,
    paginaAtual * POR_PAGINA,
  );
  const completas = doTipo.filter(completa).length;
  const info = INFO_TIPO[tipo];

  const filtrar = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPagina(1);
  };
  const alternar = (id: string) =>
    setSelecionadas((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );
  const escolhidas = selecionadas
    .map((id) => fichas.find((f) => f.id === id))
    .filter((f): f is FichaProducao => Boolean(f));

  return (
    <>
      <BannerCadastro
        titulo="Ficha de produção"
        descricao="Escolha uma ficha para gerar a folha da equipe: foto, ingredientes com as quantidades e modo de preparo, sem custos, pronta para imprimir."
        icone={ChefHat}
        resumo={[
          { texto: plural(doTipo.length, info.singular, info.plural), icone: info.icone },
          { texto: plural(completas, "completa", "completas"), icone: CircleCheck },
          ...(doTipo.length - completas
            ? [
                {
                  texto: plural(doTipo.length - completas, "com pendência", "com pendências"),
                  icone: CircleAlert,
                },
              ]
            : []),
        ]}
        abas={
          <div role="tablist" aria-label="Tipo de ficha" className="flex flex-wrap gap-2">
            {ABAS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tipo === t}
                onClick={() => filtrar(setTipo)(t)}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-highlight focus-visible:outline-none",
                  tipo === t
                    ? "bg-highlight text-highlight-foreground"
                    : "bg-white/10 text-primary-foreground ring-1 ring-white/15 hover:bg-white/20",
                )}
              >
                {INFO_TIPO[t].titulo}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    tipo === t ? "bg-black/10" : "bg-white/15",
                  )}
                >
                  {fichas.filter((f) => f.tipo === t).length}
                </span>
              </button>
            ))}
          </div>
        }
        filtros={
          <label className="w-full sm:w-48">
            <span className="sr-only">Situação</span>
            <SelectNativo
              value={situacao}
              onChange={(e) => filtrar(setSituacao)(e.target.value as Situacao)}
              className="h-11 border-white/15 bg-white/10 text-primary-foreground [&>option]:text-foreground"
            >
              <option value="todas">Todas</option>
              <option value="completas">Completas</option>
              <option value="pendentes">Com pendências</option>
            </SelectNativo>
          </label>
        }
        busca={busca}
        onBusca={filtrar(setBusca)}
        placeholderBusca={`Buscar ${info.singular} ou categoria`}
        ordens={ORDENS}
        ordem={ordem}
        onOrdem={setOrdem}
      />

      <section ref={topo} className="flex scroll-mt-20 flex-col gap-4">
        {!doTipo.length ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
            <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
              <info.icone className="size-6" />
            </span>
            <p className="font-medium">Nenhum{tipo === "massa" ? "a" : ""} {info.singular} cadastrad{tipo === "massa" ? "a" : "o"} ainda.</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              A ficha de produção usa a ficha técnica do Precificar: crie lá
              com os ingredientes e o modo de preparo.
            </p>
            <Button variant="highlight" size="lg" render={<Link href={`${BASE}/${info.segmento}`} />}>
              Ir para {info.titulo}
            </Button>
          </div>
        ) : !visiveis.length ? (
          <VazioCadastro
            icone={info.icone}
            busca={termo ? busca : undefined}
            textoVazio="Nenhuma ficha nesta situação."
            dicaVazia="Escolha outra situação para ver as demais."
            rotuloNovo="Ver todas"
            onLimpar={() => filtrar(setBusca)("")}
            onNovo={() => filtrar(setSituacao)("todas")}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {visiveis.length === doTipo.length
                  ? plural(doTipo.length, info.singular, info.plural)
                  : `${visiveis.length} de ${doTipo.length}`}
                {" · "}marque várias para imprimir juntas
              </p>
              <button
                type="button"
                onClick={() =>
                  setSelecionadas((s) => [
                    ...s,
                    ...visiveis.map((f) => f.id).filter((id) => !s.includes(id)),
                  ])
                }
                className="rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Marcar todas
              </button>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {daPagina.map((f) => (
                <CardFicha
                  key={f.id}
                  ficha={f}
                  marcada={selecionadas.includes(f.id)}
                  onMarcar={() => alternar(f.id)}
                  onAbrir={() => setAbertas([f])}
                />
              ))}
            </ul>
            {totalPaginas > 1 && (
              <Paginacao
                pagina={paginaAtual}
                total={totalPaginas}
                inicio={(paginaAtual - 1) * POR_PAGINA + 1}
                fim={Math.min(paginaAtual * POR_PAGINA, visiveis.length)}
                itens={visiveis.length}
                onPagina={(p) => {
                  setPagina(p);
                  topo.current?.scrollIntoView({ behavior: "smooth" });
                }}
              />
            )}
          </>
        )}
      </section>

      {/* Fichas marcadas: imprimir juntas */}
      {escolhidas.length > 0 && (
        <div className="sticky bottom-4 z-20 mx-auto flex w-full max-w-xl items-center gap-3 rounded-2xl bg-foreground p-2 pl-4 text-background shadow-lg">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {plural(escolhidas.length, "ficha marcada", "fichas marcadas")}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelecionadas([])}
            aria-label="Desmarcar todas"
            title="Desmarcar todas"
            className="text-background hover:bg-white/10 hover:text-background"
          >
            <X />
          </Button>
          <Button variant="highlight" onClick={() => setAbertas(escolhidas)}>
            <Printer data-icon="inline-start" />
            Imprimir
          </Button>
        </div>
      )}

      {abertas && (
        <ModalFichaProducao
          escolhidas={abertas}
          todas={fichas}
          negocio={negocio}
          fotosAtivas={fotosAtivas}
          onFechar={() => setAbertas(null)}
        />
      )}
    </>
  );
}

function CardFicha({
  ficha: f,
  marcada,
  onMarcar,
  onAbrir,
}: {
  ficha: FichaProducao;
  marcada: boolean;
  onMarcar: () => void;
  onAbrir: () => void;
}) {
  const ingredientes = f.itens.filter((i) => i.grupo !== "embalagem").length;
  const avisos = f.pendencias.filter((p) => p !== "peso");
  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl bg-card ring-1 transition-shadow hover:shadow-md",
        marcada ? "ring-2 ring-primary" : "ring-foreground/10",
      )}
    >
      <div className="flex gap-3 p-4">
        <button
          type="button"
          onClick={onAbrir}
          className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground ring-1 ring-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`Abrir a ficha de produção de ${f.nome}`}
          tabIndex={-1}
        >
          {f.foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto do R2, já reduzida
            <img src={f.foto} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <ImageOff className="size-5" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-semibold leading-snug" title={f.nome}>
            {f.nome}
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {f.categoria ?? "Sem categoria"}
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <li className="flex items-center gap-1">
              <Scale className="size-3.5" />
              Rende {formatarNumero(f.rendimento)} un.
            </li>
            <li className="flex items-center gap-1">
              <Wheat className="size-3.5" />
              {plural(ingredientes, "item", "itens")}
            </li>
            {f.tempoMin && (
              <li className="flex items-center gap-1">
                <Clock className="size-3.5" />
                {formatarTempo(f.tempoMin)}
              </li>
            )}
          </ul>
        </div>
        <label className="-mt-1 -mr-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-muted">
          <span className="sr-only">Marcar {f.nome} para imprimir</span>
          <input
            type="checkbox"
            checked={marcada}
            onChange={onMarcar}
            className="size-4.5 cursor-pointer accent-primary"
          />
        </label>
      </div>

      <div className="flex min-h-7 flex-wrap gap-1.5 px-4 pb-3">
        {avisos.length ? (
          avisos.map((p) => (
            <span
              key={p}
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                p === "foto"
                  ? "bg-muted text-muted-foreground"
                  : "bg-highlight-soft text-highlight-foreground",
              )}
            >
              {PENDENCIAS[p]}
            </span>
          ))
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
            <CircleCheck className="size-3" />
            Completa
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onAbrir}
        className="mt-auto flex items-center justify-center gap-2 border-t bg-muted/50 py-2.5 text-sm font-semibold transition-colors hover:bg-primary-soft hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <ChefHat className="size-4" />
        Ficha de produção
      </button>
    </li>
  );
}
