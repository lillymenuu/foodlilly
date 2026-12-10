"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  FolderOpen,
  LoaderCircle,
  Package,
  Percent,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";

import { CampoModal } from "@/components/cadastro";
import { Aviso } from "@/components/formulario";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  formatarMoeda,
  formatarPercentual,
  mascaraMoeda,
  paraNumero,
  paraTexto,
} from "@/lib/numero-br";
import { normalizar } from "@/lib/texto";

import { excluirSimulacao } from "./actions";
import type { ProdutoCatalogo, Taxas } from "./calculo";
import type { SimulacaoSalva } from "./tela-simulador";

function Rodape({
  rotulo,
  salvando,
  variante = "highlight",
}: {
  rotulo: string;
  salvando?: boolean;
  variante?: "highlight" | "default";
}) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
      <DialogClose
        render={<Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />}
      >
        Cancelar
      </DialogClose>
      <Button
        type="submit"
        size="lg"
        variant={variante}
        disabled={salvando}
        className="h-11 sm:flex-1"
      >
        {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
        {rotulo}
      </Button>
    </div>
  );
}

// ------------------------------------------------------------ Produto do catálogo

export function ModalProduto({
  catalogo,
  noCombo,
  onAdicionar,
  onFechar,
}: {
  catalogo: ProdutoCatalogo[];
  /** Quantidade de cada produto já no combo (por id da ficha). */
  noCombo: Map<string, number>;
  onAdicionar: (p: ProdutoCatalogo) => void;
  onFechar: () => void;
}) {
  const [busca, setBusca] = useState("");
  const filtro = normalizar(busca);
  const lista = filtro
    ? catalogo.filter(
        (p) => normalizar(p.nome).includes(filtro) || normalizar(p.categoria).includes(filtro),
      )
    : catalogo;

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <ModalCabecalho
          tipo="novo"
          icone={Package}
          titulo="Adicionar produto"
          descricao="Escolha produtos do seu catálogo. Pode adicionar vários."
        />
        {catalogo.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <Package className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Você ainda não tem produtos com ficha técnica.
            </p>
            <Button render={<Link href="/modulo-precificacao/receitas/produtos" />} variant="outline">
              Cadastrar produtos
            </Button>
          </div>
        ) : (
          <>
            <div className="border-b p-4 sm:px-6">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <label htmlFor="busca-produto-simulador" className="sr-only">
                  Buscar produto
                </label>
                <Input
                  id="busca-produto-simulador"
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar produto ou categoria"
                  className="h-11 pl-9"
                  autoFocus
                />
              </div>
            </div>
            <ul className="min-h-0 flex-1 divide-y overflow-y-auto px-2 sm:px-4">
              {lista.length === 0 && (
                <li className="p-6 text-center text-sm text-muted-foreground">
                  Nenhum produto encontrado.
                </li>
              )}
              {lista.map((p) => {
                const qtd = noCombo.get(p.id) ?? 0;
                return (
                  <li key={p.id} className="flex items-center gap-3 px-2 py-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <Package className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.nome}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        Custo {formatarMoeda(p.custo)}
                        {p.preco !== null && ` · vende a ${formatarMoeda(p.preco)}`}
                      </p>
                    </div>
                    {qtd > 0 && (
                      <span className="flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                        <Check className="size-3.5" />
                        {qtd} no combo
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-10 shrink-0"
                      aria-label={`Adicionar ${p.nome} ao combo`}
                      title="Adicionar ao combo"
                      onClick={() => onAdicionar(p)}
                    >
                      <Plus />
                    </Button>
                  </li>
                );
              })}
            </ul>
            <div className="border-t bg-muted px-5 py-4 sm:px-6">
              <DialogClose render={<Button type="button" size="lg" className="h-11 w-full" />}>
                Concluir
              </DialogClose>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------ Item industrializado

export function ModalIndustrializado({
  onAdicionar,
  onFechar,
}: {
  onAdicionar: (item: { nome: string; custo: number }) => void;
  onFechar: () => void;
}) {
  const [nome, setNome] = useState("");
  const [custo, setCusto] = useState("");
  const [erros, setErros] = useState<{ nome?: string; custo?: string }>({});

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md">
        <ModalCabecalho
          tipo="novo"
          icone={ShoppingCart}
          titulo="Item industrializado"
          descricao="Comprado pronto, como um refrigerante ou um chocolate."
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const valor = paraNumero(custo);
            const novos: typeof erros = {};
            if (!nome.trim()) novos.nome = "Informe o nome do item.";
            if (valor === null || Number.isNaN(valor) || valor <= 0)
              novos.custo = "Informe o custo de 1 unidade.";
            setErros(novos);
            if (Object.keys(novos).length) return;
            onAdicionar({ nome: nome.trim().slice(0, 80), custo: valor! });
          }}
        >
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <CampoModal id="industrializado-nome" rotulo="Nome do item" erro={erros.nome}>
              <Input
                id="industrializado-nome"
                value={nome}
                maxLength={80}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Refrigerante lata 350 ml"
                className="h-11"
                aria-invalid={Boolean(erros.nome)}
                autoFocus
              />
            </CampoModal>
            <CampoModal
              id="industrializado-custo"
              rotulo="Custo por unidade"
              descricao="Quanto você paga por 1 unidade."
              erro={erros.custo}
            >
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                  R$
                </span>
                <Input
                  id="industrializado-custo"
                  inputMode="numeric"
                  value={custo}
                  onChange={(e) => setCusto(mascaraMoeda(e.target.value))}
                  placeholder="0,00"
                  className="h-11 pl-10 tabular-nums"
                  aria-invalid={Boolean(erros.custo)}
                />
              </div>
            </CampoModal>
          </div>
          <Rodape rotulo="Adicionar ao combo" />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------ Taxas

const pct = (f: number) => paraTexto(Math.round(f * 1000) / 10);

export function ModalTaxas({
  taxas,
  padrao,
  onSalvar,
  onFechar,
}: {
  taxas: Taxas;
  padrao: Taxas;
  onSalvar: (t: Taxas) => void;
  onFechar: () => void;
}) {
  const [imposto, setImposto] = useState(pct(taxas.imposto));
  const [taxa, setTaxa] = useState(pct(taxas.taxaCredito));
  const [erro, setErro] = useState<string>();

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md">
        <ModalCabecalho
          tipo="editar"
          icone={Percent}
          titulo="Taxas desta simulação"
          descricao="Descontadas do preço de cada venda."
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const i = paraNumero(imposto) ?? 0;
            const t = paraNumero(taxa) ?? 0;
            if (Number.isNaN(i) || Number.isNaN(t) || i < 0 || t < 0 || i + t >= 99)
              return setErro("Use percentuais entre 0 e 99 (somados, menos de 99%).");
            onSalvar({ imposto: i / 100, taxaCredito: t / 100 });
          }}
        >
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            {erro && <Aviso tipo="erro">{erro}</Aviso>}
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ["taxa-imposto", "Imposto", imposto, setImposto],
                  ["taxa-maquineta", "Maquineta", taxa, setTaxa],
                ] as const
              ).map(([id, rotulo, valor, set]) => (
                <CampoModal key={id} id={id} rotulo={`${rotulo} (%)`}>
                  <div className="relative">
                    <Input
                      id={id}
                      inputMode="decimal"
                      value={valor}
                      onChange={(e) => set(e.target.value.replace(/[^\d,]/g, ""))}
                      className="h-11 pr-8 tabular-nums"
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                      %
                    </span>
                  </div>
                </CampoModal>
              ))}
            </div>
            <p className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary">
              Vale só para esta simulação. As taxas do negócio (imposto{" "}
              {formatarPercentual(padrao.imposto)}, maquineta{" "}
              {formatarPercentual(padrao.taxaCredito)}) ficam em{" "}
              <Link href="/modulo-precificacao/dados-de-entrada" className="font-medium underline">
                Dados de entrada
              </Link>
              .
            </p>
            <button
              type="button"
              onClick={() => {
                setImposto(pct(padrao.imposto));
                setTaxa(pct(padrao.taxaCredito));
                setErro(undefined);
              }}
              className="self-start text-sm font-medium text-primary hover:underline"
            >
              Voltar às taxas do negócio
            </button>
          </div>
          <Rodape rotulo="Aplicar taxas" variante="default" />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------ Simulações salvas

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

export function ModalSalvas({
  salvas,
  atual,
  onAbrir,
  onExcluida,
  onFechar,
}: {
  salvas: SimulacaoSalva[];
  atual: string | null;
  onAbrir: (s: SimulacaoSalva) => void;
  onExcluida: (id: string) => void;
  onFechar: () => void;
}) {
  const [excluindo, iniciar] = useTransition();

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <ModalCabecalho
          tipo="editar"
          icone={FolderOpen}
          titulo="Simulações salvas"
          descricao="Abra para revisar ou ajustar. Os custos vêm atualizados das fichas."
        />
        {salvas.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Nenhuma simulação salva ainda.
          </p>
        ) : (
          <ul className="min-h-0 flex-1 divide-y overflow-y-auto px-2 sm:px-4">
            {salvas.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {s.nome}
                    {s.id === atual && (
                      <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                        aberta
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatarMoeda(s.preco)} · {s.itens.length}{" "}
                    {s.itens.length === 1 ? "item" : "itens"} · {dataHora(s.atualizadoEm)}
                  </p>
                </div>
                <Button type="button" variant="outline" onClick={() => onAbrir(s)}>
                  Abrir
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Excluir ${s.nome}`}
                  title="Excluir"
                  disabled={excluindo}
                  onClick={() =>
                    notificar.confirmar({
                      id: `excluir-simulacao-${s.id}`,
                      mensagem: `Excluir "${s.nome}"?`,
                      confirmar: "Excluir",
                      aoConfirmar: () =>
                        iniciar(async () => {
                          const r = await excluirSimulacao(s.id);
                          if (!r.ok) return void notificar.erro("Não foi possível excluir", r.mensagem);
                          notificar.sucesso("Simulação excluída", s.nome);
                          onExcluida(s.id);
                        }),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
