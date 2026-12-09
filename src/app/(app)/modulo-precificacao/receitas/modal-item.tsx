"use client";

import { useState } from "react";
import { Check, CirclePlus, Search } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalFormulario } from "@/components/cadastro";
import { InputUnidade } from "@/components/formulario";
import { normalizar } from "@/lib/texto";
import { paraNumero, paraTexto } from "@/lib/numero-br";

import { notificar } from "@/components/notificacoes";

import { ModalInsumo } from "../insumos/modais-insumo";
import type { Categoria as CategoriaInsumo } from "../insumos/tipos";
import type { TipoItem } from "./calculo";

export type OpcaoItem = {
  id: string;
  nome: string;
  detalhe?: string;
  grupo: string;
  unidade: string;
  aviso?: string;
  /** Receita/produto: rendimento e peso de 1 unidade (para a opção Unidade). */
  rendimento?: number;
  gramasPorUnidade?: number | null;
};

const arredondar = (n: number, casas: number) => {
  const f = 10 ** casas;
  return Math.round(n * f) / f;
};
const qtd = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export const ROTULO_ITEM: Record<
  TipoItem,
  { singular: string; genero: "m" | "f"; quantidade: string }
> = {
  ingrediente: {
    singular: "ingrediente",
    genero: "m",
    quantidade: "Quantidade",
  },
  embalagem: { singular: "embalagem", genero: "f", quantidade: "Quantidade" },
  receita: {
    singular: "receita",
    genero: "f",
    quantidade: "Quantidade (gramas)",
  },
  produto: {
    singular: "produto",
    genero: "m",
    quantidade: "Quantidade (gramas)",
  },
  mao_obra: {
    singular: "mão de obra",
    genero: "f",
    quantidade: "Tempo de trabalho (minutos)",
  },
  equipamento: {
    singular: "equipamento",
    genero: "m",
    quantidade: "Tempo de uso (minutos)",
  },
};

/** Adicionar (sem `atual`) ou alterar a quantidade (com `atual`) de um item da composição. */
export function ModalItem({
  tipo,
  opcoes,
  categoriasInsumo,
  atual,
  onFechar,
  onConfirmar,
}: {
  tipo: TipoItem;
  opcoes: OpcaoItem[];
  /** Para cadastrar um insumo novo sem sair da ficha (ingrediente e embalagem). */
  categoriasInsumo?: CategoriaInsumo[];
  atual?: { refId: string; quantidade: number; emUnidades?: boolean };
  onFechar: () => void;
  onConfirmar: (refId: string, quantidade: number, emUnidades: boolean) => void;
}) {
  const r = ROTULO_ITEM[tipo];
  const [busca, setBusca] = useState("");
  const [selecionado, setSelecionado] = useState(atual?.refId ?? "");
  const [quantidade, setQuantidade] = useState(
    atual ? paraTexto(atual.quantidade) : "",
  );
  const [erros, setErros] = useState<Record<string, string>>({});
  const [novoInsumo, setNovoInsumo] = useState(false);
  // Insumo recém-criado: aparece na lista antes de a página atualizar.
  const [criado, setCriado] = useState<OpcaoItem>();
  const ehInsumo = tipo === "ingrediente" || tipo === "embalagem";
  const ehFicha = tipo === "receita" || tipo === "produto";
  const [emUnidades, setEmUnidades] = useState(Boolean(atual?.emUnidades));

  const todas =
    criado && !opcoes.some((o) => o.id === criado.id)
      ? [criado, ...opcoes]
      : opcoes;
  const termo = normalizar(busca);
  const filtradas = termo
    ? todas.filter((o) => normalizar(`${o.nome} ${o.grupo}`).includes(termo))
    : todas;
  const grupos = [...new Set(filtradas.map((o) => o.grupo))];
  const escolhida = todas.find((o) => o.id === selecionado);
  const porUnidade = escolhida?.gramasPorUnidade ?? null;

  /** Troca gramas ⇄ unidades, convertendo o valor digitado quando dá (há peso de 1 unidade). */
  function trocarMedida(unidades: boolean) {
    if (unidades === emUnidades) return;
    setEmUnidades(unidades);
    const n = paraNumero(quantidade);
    if (porUnidade && n != null && !Number.isNaN(n) && n > 0)
      setQuantidade(
        paraTexto(
          unidades
            ? arredondar(n / porUnidade, 2)
            : arredondar(n * porUnidade, 1),
        ),
      );
  }

  const n = paraNumero(quantidade);
  const valorOk = n != null && !Number.isNaN(n) && n > 0;
  const dicaFicha =
    !ehFicha || !escolhida
      ? undefined
      : emUnidades
        ? porUnidade
          ? `1 un. ≈ ${qtd(porUnidade)} g${valorOk ? ` · ${qtd(n)} un. ≈ ${qtd(n * porUnidade)} g` : ""} (rende ${qtd(escolhida.rendimento ?? 1)} un.)`
          : `A ficha rende ${qtd(escolhida.rendimento ?? 1)} un.; informe o peso total dela para ver os gramas.`
        : porUnidade && valorOk
          ? `≈ ${qtd(n / porUnidade)} un. (1 un. ≈ ${qtd(porUnidade)} g)`
          : undefined;

  function enviar() {
    const e: Record<string, string> = {};
    const n = paraNumero(quantidade);
    if (!selecionado)
      e.item = `Escolha ${r.genero === "f" ? "uma" : "um"} ${r.singular}.`;
    if (n == null || Number.isNaN(n) || n <= 0)
      e.quantidade = "Informe uma quantidade maior que zero.";
    if (Object.keys(e).length || !n) {
      setErros(e);
      return;
    }
    onConfirmar(selecionado, n, ehFicha && emUnidades);
  }

  return (
    <ModalFormulario
      editando={Boolean(atual)}
      item={r.singular}
      genero={r.genero}
      subtitulo={atual ? escolhida?.nome : undefined}
      descricaoNovo={
        tipo === "mao_obra" || tipo === "equipamento"
          ? "Selecione e informe o tempo."
          : "Selecione e informe a quantidade usada."
      }
      salvando={false}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      {!atual && (
        <div className="flex flex-col gap-2">
          <label className="relative">
            <span className="sr-only">Buscar</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar..."
              autoFocus
              className="h-10 w-full rounded-lg border border-input bg-muted/60 pr-3 pl-9 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            />
          </label>
          <div
            role="listbox"
            aria-label={`Escolha ${r.genero === "f" ? "a" : "o"} ${r.singular}`}
            className={cn(
              "max-h-56 overflow-y-auto rounded-xl border p-1.5",
              erros.item && "border-destructive/60",
            )}
          >
            {grupos.length ? (
              grupos.map((g) => (
                <div key={g}>
                  <p className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                    {g}
                  </p>
                  {filtradas
                    .filter((o) => o.grupo === g)
                    .map((o) => {
                      const ativo = o.id === selecionado;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          role="option"
                          aria-selected={ativo}
                          onClick={() => {
                            setSelecionado(o.id);
                            setErros((x) => ({ ...x, item: "" }));
                          }}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                            ativo &&
                              "bg-primary-soft font-medium text-primary hover:bg-primary-soft",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{o.nome}</span>
                            {(o.detalhe || o.aviso) && (
                              <span
                                className={cn(
                                  "block truncate text-xs",
                                  o.aviso
                                    ? "text-amber-700"
                                    : "text-muted-foreground",
                                )}
                              >
                                {o.aviso ?? o.detalhe}
                              </span>
                            )}
                          </span>
                          {ativo && <Check className="size-4 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              ))
            ) : (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                {opcoes.length
                  ? "Nada encontrado."
                  : "Nenhuma opção cadastrada ainda."}
              </p>
            )}
          </div>
          {erros.item && (
            <p className="text-xs text-destructive">{erros.item}</p>
          )}
          {ehInsumo && categoriasInsumo && (
            <button
              type="button"
              onClick={() => setNovoInsumo(true)}
              className="flex items-center justify-center gap-1.5 self-start rounded-lg px-1 py-1 text-sm font-medium text-highlight-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <CirclePlus className="size-4 text-highlight-strong" />
              Não encontrou? Cadastrar novo insumo
            </button>
          )}
        </div>
      )}

      {ehFicha && (
        <div className="flex flex-col gap-2">
          <span id="item-medida" className="text-sm font-medium">
            Unidade
          </span>
          <div
            role="radiogroup"
            aria-labelledby="item-medida"
            className="inline-flex self-start rounded-lg bg-muted p-1"
          >
            {(
              [
                [false, "Gramas"],
                [true, "Unidade"],
              ] as const
            ).map(([valor, rotulo]) => (
              <button
                key={rotulo}
                type="button"
                role="radio"
                aria-checked={emUnidades === valor}
                onClick={() => trocarMedida(valor)}
                className={cn(
                  "rounded-md px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  emUnidades === valor &&
                    "bg-card text-primary shadow-sm ring-1 ring-foreground/10 hover:text-primary",
                )}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>
      )}

      <CampoModal
        id="item-quantidade"
        rotulo={ehFicha && emUnidades ? "Quantidade (unidades)" : r.quantidade}
        descricao={
          escolhida && ehInsumo
            ? `Na unidade do insumo: ${escolhida.unidade}.`
            : dicaFicha
        }
        erro={erros.quantidade}
      >
        <InputUnidade
          id="item-quantidade"
          inputMode="decimal"
          sufixo={
            ehFicha
              ? emUnidades
                ? "un."
                : "g"
              : (escolhida?.unidade ??
                (tipo === "mao_obra" || tipo === "equipamento"
                  ? "min"
                  : undefined))
          }
          value={quantidade}
          onChange={(e) => {
            setQuantidade(e.target.value);
            setErros((x) => ({ ...x, quantidade: "" }));
          }}
          placeholder={
            tipo === "mao_obra" || tipo === "equipamento"
              ? "Ex.: 30"
              : "Ex.: 200"
          }
          autoFocus={Boolean(atual)}
          aria-invalid={Boolean(erros.quantidade)}
        />
      </CampoModal>
      {novoInsumo && categoriasInsumo && (
        <ModalInsumo
          categorias={categoriasInsumo}
          nomeInicial={busca.trim()}
          categoriaInicial={
            tipo === "embalagem"
              ? categoriasInsumo.find((c) => c.sistema)?.id
              : undefined
          }
          onFechar={() => setNovoInsumo(false)}
          onConcluido={(titulo, descricao, novo) => {
            setNovoInsumo(false);
            notificar.sucesso(titulo, descricao);
            if (novo) {
              setCriado({
                id: novo.id,
                nome: novo.nome,
                grupo: "Recém-cadastrado",
                unidade: "",
              });
              setSelecionado(novo.id);
              setBusca("");
              setErros((x) => ({ ...x, item: "" }));
            }
          }}
        />
      )}
    </ModalFormulario>
  );
}
