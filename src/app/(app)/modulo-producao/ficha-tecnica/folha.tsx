"use client";

import { useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import {
  Clock,
  Cog,
  Layers,
  ListOrdered,
  Package,
  Scale,
  Scissors,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { INFO_TIPO } from "@/app/(app)/modulo-precificacao/receitas/tipos";

import {
  formatarNumero,
  formatarQuantidade,
  formatarTempo,
  montarFolhas,
  textoQuantidade,
  type FichaNaFolha,
  type GrupoLinha,
} from "./tipos";

/*
 * Folhas A4 da ficha de produção, em milímetros: a prévia na tela e a impressão
 * usam o mesmo HTML (a impressão copia `.paginas-producao` para um iframe).
 * Folha: 210 × 297 mm com 10 mm de margem. Com 2 por folha, cada ficha tem uma
 * metade de 131 mm; a que não cabe (medida aqui) fica com a folha inteira.
 */

/** CSS extra da impressão (ver `imprimirElemento`). */
export const CSS_IMPRESSAO =
  "@page{size:A4;margin:0}" +
  ".paginas-producao{display:block!important;gap:0!important;padding:0!important}" +
  ".pagina-producao{box-shadow:none!important;border-radius:0!important;margin:0!important;break-after:page}" +
  ".pagina-producao:last-child{break-after:auto}" +
  // Um pouco menor que 297 mm: evita uma folha em branco no fim por arredondamento.
  ".pagina-producao.fixa{height:296.5mm!important}" +
  ".pagina-producao.livre{min-height:296.5mm!important}";

export function PaginasImpressao({
  fichas,
  porFolha,
  negocio,
  ref,
}: {
  fichas: FichaNaFolha[];
  porFolha: 1 | 2;
  negocio: string;
  ref?: Ref<HTMLDivElement>;
}) {
  // Fichas que não couberam na metade da folha (só cresce; o pai troca a `key` ao mudar as opções).
  const [cheias, setCheias] = useState<ReadonlySet<string>>(new Set());
  const folhas = montarFolhas(fichas, porFolha, cheias);
  const impressaEm = useMemo(
    () =>
      new Date().toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }),
    [],
  );

  const marcarCheia = (id: string) =>
    setCheias((s) => (s.has(id) ? s : new Set(s).add(id)));

  return (
    <div ref={ref} className="paginas-producao flex flex-col items-center gap-6">
      {folhas.map((folha, n) => (
        <section
          key={folha.fichas.map((f) => f.ficha.id).join("-")}
          className={cn(
            "pagina-producao flex w-[210mm] shrink-0 flex-col bg-white p-[10mm] text-foreground shadow-md ring-1 ring-foreground/10",
            folha.metade ? "fixa h-[297mm]" : "livre min-h-[297mm]",
          )}
        >
          <div className="flex min-h-0 flex-1 flex-col">
            {folha.metade ? (
              <>
                <Metade item={folha.fichas[0]} onCheia={marcarCheia} />
                <div className="relative flex h-[8mm] shrink-0 items-center">
                  {folha.fichas[1] && (
                    <>
                      <div className="w-full border-t border-dashed border-muted-foreground/40" />
                      <Scissors className="absolute left-0 size-[3.5mm] -translate-x-1/2 bg-white text-muted-foreground/60" />
                    </>
                  )}
                </div>
                {folha.fichas[1] && (
                  <Metade item={folha.fichas[1]} onCheia={marcarCheia} />
                )}
              </>
            ) : (
              <Ficha item={folha.fichas[0]} inteira />
            )}
          </div>
          <footer className="mt-[3mm] flex shrink-0 items-center justify-between gap-[4mm] border-t pt-[2mm] text-[7pt] text-muted-foreground">
            <span className="truncate">
              {negocio ? `${negocio} · ` : ""}Ficha de produção · impressa em{" "}
              {impressaEm}
            </span>
            <span className="tabular-nums">
              {n + 1}/{folhas.length}
            </span>
          </footer>
        </section>
      ))}
    </div>
  );
}

/** Metade da folha: mede se a ficha coube. */
function Metade({
  item,
  onCheia,
}: {
  item: FichaNaFolha;
  onCheia: (id: string) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (el && el.scrollHeight > el.clientHeight + 2) onCheia(item.ficha.id);
  });
  return (
    <div ref={caixa} className="h-[131mm] shrink-0 overflow-hidden">
      <Ficha item={item} />
    </div>
  );
}

const SECOES: Record<GrupoLinha, { titulo: string; icone: LucideIcon }> = {
  receita: { titulo: "Receitas usadas", icone: Layers },
  ingrediente: { titulo: "Ingredientes", icone: Wheat },
  embalagem: { titulo: "Embalagens", icone: Package },
};

function Ficha({ item, inteira }: { item: FichaNaFolha; inteira?: boolean }) {
  const { ficha: f, fator } = item;
  const rendimento = f.rendimento * fator;
  const porUnidade =
    f.pesoTotalG && f.rendimento > 0 ? f.pesoTotalG / f.rendimento : null;

  const dados: [string, string][] = [
    ...(fator !== 1
      ? ([
          [
            "Produzir",
            `${formatarNumero(fator)} ${fator > 0 && fator <= 1 ? "receita" : "receitas"}`,
          ],
        ] as [string, string][])
      : []),
    ["Rende", `${formatarNumero(rendimento)} un.`],
    ...(f.pesoTotalG
      ? ([
          ["Peso total", textoQuantidade(f.pesoTotalG * fator, "g")],
          ["Peso por unidade", textoQuantidade(porUnidade!, "g")],
        ] as [string, string][])
      : []),
    ...(f.tempoMin
      ? ([["Tempo", formatarTempo(f.tempoMin)]] as [string, string][])
      : []),
  ];

  const cabecalho = (
    <header className="flex">
      <div className="min-w-0 flex-1">
        <p className="text-[7pt] font-semibold tracking-wide text-primary uppercase">
          Ficha de produção · {INFO_TIPO[f.tipo].singular}
          {f.categoria ? ` · ${f.categoria}` : ""}
        </p>
        <h2
          className={cn(
            "font-bold tracking-tight",
            inteira ? "text-[18pt] leading-tight" : "text-[14pt] leading-tight",
          )}
        >
          {f.nome}
        </h2>
        {item.para && (
          <p className="mt-[0.5mm] text-[7.5pt] text-muted-foreground">
            Para: {item.para.join(", ")}
          </p>
        )}
        <dl className="mt-[2.5mm] flex flex-wrap gap-[1.5mm]">
          {dados.map(([rotulo, valor]) => (
            <div
              key={rotulo}
              className={cn(
                "flex items-center gap-[1mm] rounded-full px-[2.5mm] py-[0.8mm] text-[7.5pt]",
                rotulo === "Produzir"
                  ? "bg-highlight-soft text-highlight-foreground"
                  : "bg-primary-soft text-primary",
              )}
            >
              {rotulo === "Tempo" ? (
                <Clock className="size-[3mm]" />
              ) : rotulo === "Rende" ? (
                <Scale className="size-[3mm]" />
              ) : null}
              <dt>{rotulo}:</dt>
              <dd className="font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  );

  const itens = (
    <div className="flex min-w-0 flex-col gap-[3mm]">
      {(["receita", "ingrediente", "embalagem"] as const).map((grupo) => {
        const linhas = f.itens.filter((i) => i.grupo === grupo);
        if (!linhas.length) return null;
        const S = SECOES[grupo];
        return (
          <section key={grupo}>
            <Titulo icone={S.icone}>{S.titulo}</Titulo>
            <ul className="divide-y divide-foreground/10">
              {linhas.map((l, n) => {
                const q = formatarQuantidade(l.quantidade * fator, l.unidade);
                return (
                  <li key={n} className="flex items-center gap-[2mm] py-[0.9mm]">
                    <span className="size-[3mm] shrink-0 rounded-[0.6mm] border border-foreground/40" />
                    <span className="min-w-0 flex-1">{l.nome}</span>
                    <span className="shrink-0 tabular-nums">
                      <b>{q.numero}</b> {q.unidade}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {f.equipamentos.length > 0 && (
        <section>
          <Titulo icone={Cog}>Equipamentos</Titulo>
          <ul className="divide-y divide-foreground/10">
            {f.equipamentos.map((e, n) => (
              <li key={n} className="flex items-center gap-[2mm] py-[0.9mm]">
                <span className="min-w-0 flex-1">{e.nome}</span>
                <span className="shrink-0 tabular-nums">
                  {formatarTempo(e.minutos)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!f.itens.length && (
        <p className="rounded-[2mm] border border-dashed p-[2.5mm] text-muted-foreground">
          Nenhum ingrediente na ficha técnica.
        </p>
      )}
    </div>
  );

  const preparo = (
    <section className="min-w-0">
      <Titulo icone={ListOrdered}>Modo de preparo</Titulo>
      {f.passos.length ? (
        <ol className="flex flex-col gap-[1.8mm]">
          {f.passos.map((passo, n) => (
            <li key={n} className="flex gap-[2mm]">
              <span className="flex size-[4.5mm] shrink-0 items-center justify-center rounded-full bg-primary text-[7pt] font-semibold text-primary-foreground">
                {n + 1}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap">{passo}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-[2mm] border border-dashed p-[2.5mm] text-muted-foreground">
          Modo de preparo ainda não preenchido. Edite a ficha técnica para
          adicionar o passo a passo.
        </p>
      )}
    </section>
  );

  const classeArtigo = cn("leading-snug", inteira ? "text-[10pt]" : "text-[8.5pt]");

  // Com foto: título e ingredientes à esquerda; foto grande e modo de preparo à direita.
  if (f.foto)
    return (
      <article className={cn(classeArtigo, "grid grid-cols-2 gap-x-[6mm]")}>
        <div className="flex min-w-0 flex-col gap-[3mm]">
          {cabecalho}
          <div className="border-t pt-[3mm]">{itens}</div>
        </div>
        <div className="flex min-w-0 flex-col gap-[3mm]">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto do R2, também copiada para a impressão */}
          <img
            src={f.foto}
            alt=""
            className={cn(
              "w-full rounded-[3mm] object-cover ring-1 ring-foreground/10",
              inteira ? "aspect-[15/16]" : "mx-auto aspect-[15/16] max-w-[78mm]",
            )}
          />
          {preparo}
        </div>
      </article>
    );

  return (
    <article className={cn(classeArtigo, "flex flex-col gap-[3mm]")}>
      {cabecalho}
      <div className="grid grid-cols-2 gap-[6mm] border-t pt-[3mm]">
        {itens}
        {preparo}
      </div>
    </article>
  );
}

function Titulo({
  icone: Icone,
  children,
}: {
  icone: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <h3 className="mb-[1.2mm] flex items-center gap-[1.5mm] text-[8.5pt] font-semibold">
      <Icone className="size-[3.5mm] text-highlight-strong" />
      {children}
    </h3>
  );
}
