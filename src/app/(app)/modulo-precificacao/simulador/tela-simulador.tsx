"use client";

import { useLayoutEffect, useMemo, useState, useTransition } from "react";
import {
  ChevronDown,
  Copy,
  FileSpreadsheet,
  FileText,
  FilePlus2,
  FolderOpen,
  Info,
  LoaderCircle,
  Minus,
  Package,
  Plus,
  Save,
  Share2,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { ItemSimulacao } from "@/db/schema";
import {
  formatarMoeda,
  formatarPercentual,
  mascaraMoeda,
  paraNumero,
  paraTexto,
} from "@/lib/numero-br";

import { classificarMargem } from "../receitas/calculo";
import { salvarSimulacao } from "./actions";
import { baixarExcelSimulacao, baixarPdfSimulacao } from "./arquivos";
import {
  custoDoCombo,
  dadosDoItem,
  nomePadrao,
  simular,
  type ItemCombo,
  type ProdutoCatalogo,
  type ResultadoSimulacao,
  type Taxas,
} from "./calculo";
import { ModalIndustrializado, ModalProduto, ModalSalvas, ModalTaxas } from "./modais";

export type SimulacaoSalva = {
  id: string;
  nome: string;
  itens: ItemSimulacao[];
  preco: number;
  imposto: number | null;
  taxaCredito: number | null;
  atualizadoEm: string;
};

type Modal = "produto" | "industrializado" | "taxas" | "salvas" | null;

const novaChave = () => crypto.randomUUID();
const mesmasTaxas = (a: Taxas, b: Taxas) =>
  Math.abs(a.imposto - b.imposto) < 1e-6 && Math.abs(a.taxaCredito - b.taxaCredito) < 1e-6;

export function TelaSimulador({
  catalogo,
  taxasPadrao,
  apps,
  margemMeta,
  negocio,
  salvas: salvasIniciais,
}: {
  catalogo: ProdutoCatalogo[];
  taxasPadrao: Taxas;
  apps: { nome: string; taxa: number }[];
  /** Margem meta do negócio (0 a 1), a mesma dos Relatórios. */
  margemMeta: number;
  negocio: string;
  salvas: SimulacaoSalva[];
}) {
  const porId = useMemo(() => new Map(catalogo.map((p) => [p.id, p])), [catalogo]);

  const [itens, setItens] = useState<ItemCombo[]>([]);
  const [precoTexto, setPrecoTexto] = useState("");
  const [taxas, setTaxas] = useState<Taxas>(taxasPadrao);
  const [simId, setSimId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  // Lista local: some na hora ao excluir; o `refresh()` traz a do servidor.
  const [excluidas, setExcluidas] = useState<Set<string>>(new Set());
  const salvas = salvasIniciais.filter((s) => !excluidas.has(s.id));

  // A página fica guardada escondida ao navegar (Cache Components): fecha os modais.
  useLayoutEffect(() => () => setModal(null), []);

  const preco = paraNumero(precoTexto) ?? 0;
  const custo = custoDoCombo(itens, porId);
  const unidades = itens.reduce((s, i) => s + i.quantidade, 0);
  const pronto = itens.length > 0 && preco > 0;
  const resultado = pronto ? simular(itens, porId, preco, taxas, margemMeta, apps) : null;

  // Preço "separado": soma dos preços das fichas (quando todos os itens têm preço).
  const separado = itens.every((i) => i.tipo === "produto" && porId.get(i.fichaId)?.preco != null)
    ? itens.reduce(
        (s, i) => s + (i.tipo === "produto" ? (porId.get(i.fichaId)?.preco ?? 0) : 0) * i.quantidade,
        0,
      )
    : null;

  const noCombo = new Map(
    itens.flatMap((i) => (i.tipo === "produto" ? [[i.fichaId, i.quantidade] as const] : [])),
  );

  function adicionarProduto(p: ProdutoCatalogo) {
    setItens((atual) =>
      atual.some((i) => i.tipo === "produto" && i.fichaId === p.id)
        ? atual.map((i) =>
            i.tipo === "produto" && i.fichaId === p.id
              ? { ...i, quantidade: Math.min(i.quantidade + 1, 999) }
              : i,
          )
        : [...atual, { chave: novaChave(), tipo: "produto", fichaId: p.id, quantidade: 1 }],
    );
  }

  function mudarQuantidade(chave: string, delta: number) {
    setItens((atual) =>
      atual.map((i) =>
        i.chave === chave
          ? { ...i, quantidade: Math.max(1, Math.min(999, i.quantidade + delta)) }
          : i,
      ),
    );
  }

  function novaSimulacao() {
    setItens([]);
    setPrecoTexto("");
    setTaxas(taxasPadrao);
    setSimId(null);
    setNome("");
  }

  function abrir(s: SimulacaoSalva) {
    setItens(s.itens.map((i) => ({ ...i, chave: novaChave() })));
    setPrecoTexto(paraTexto(s.preco, 2));
    setTaxas({
      imposto: s.imposto ?? taxasPadrao.imposto,
      taxaCredito: s.taxaCredito ?? taxasPadrao.taxaCredito,
    });
    setSimId(s.id);
    setNome(s.nome);
    setModal(null);
    notificar.info("Simulação aberta", s.nome);
  }

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Simulador de promoções</h1>
          <p className="text-sm text-muted-foreground">
            Monte um combo, defina o preço e veja quanto sobra em cada venda.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(simId || itens.length > 0) && (
            <Button variant="outline" onClick={novaSimulacao}>
              <FilePlus2 data-icon="inline-start" />
              Nova simulação
            </Button>
          )}
          <Button variant="outline" onClick={() => setModal("salvas")}>
            <FolderOpen data-icon="inline-start" />
            Simulações salvas
            {salvas.length > 0 && (
              <span className="ml-1 rounded-full bg-primary-soft px-1.5 text-xs font-semibold text-primary tabular-nums">
                {salvas.length}
              </span>
            )}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          {/* Combo */}
          <section className="rounded-2xl border bg-card">
            <div className="flex items-center justify-between gap-3 p-5 pb-4 sm:px-6">
              <h2 className="text-lg font-semibold">Combo</h2>
              {itens.length > 0 && (
                <span className="text-sm text-muted-foreground">
                  {itens.length} {itens.length === 1 ? "item" : "itens"} · {unidades}{" "}
                  {unidades === 1 ? "unidade" : "unidades"}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-4 px-5 pb-5 sm:px-6">
              {itens.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center">
                  <Package className="size-7 text-muted-foreground" />
                  <p className="font-medium">Nenhum item ainda</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Adicione produtos do seu catálogo ou itens comprados prontos, como um
                    refrigerante.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {itens.map((i) => (
                    <LinhaItem
                      key={i.chave}
                      item={i}
                      catalogo={porId}
                      onMais={() => mudarQuantidade(i.chave, 1)}
                      onMenos={() => mudarQuantidade(i.chave, -1)}
                      onRemover={() => setItens((a) => a.filter((x) => x.chave !== i.chave))}
                    />
                  ))}
                </ul>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Button variant="outline" size="lg" className="h-11" onClick={() => setModal("produto")}>
                  <Plus data-icon="inline-start" />
                  Produto do catálogo
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11"
                  onClick={() => setModal("industrializado")}
                >
                  <Plus data-icon="inline-start" />
                  Item industrializado
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between border-t px-5 py-4 sm:px-6">
              <span className="text-sm text-muted-foreground">Custo do combo</span>
              <span className="font-semibold tabular-nums">{formatarMoeda(custo)}</span>
            </div>
          </section>

          {/* Preço */}
          <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
            <div>
              <h2 className="text-lg font-semibold">Preço de venda</h2>
              <p className="text-sm text-muted-foreground">Quanto o cliente vai pagar pelo combo.</p>
            </div>
            <div className="relative">
              <label htmlFor="simulador-preco" className="sr-only">
                Preço de venda do combo
              </label>
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-medium text-muted-foreground">
                R$
              </span>
              <Input
                id="simulador-preco"
                inputMode="numeric"
                value={precoTexto}
                onChange={(e) => setPrecoTexto(mascaraMoeda(e.target.value))}
                placeholder="0,00"
                className="h-14 pl-12 text-xl font-semibold tabular-nums md:text-xl"
              />
            </div>
            {separado !== null && separado > 0 && (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                Vendidos separados: <strong className="text-foreground">{formatarMoeda(separado)}</strong>
                {preco > 0 && preco < separado && (
                  <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-xs font-medium text-highlight-foreground">
                    {formatarPercentual(1 - preco / separado)} de desconto
                  </span>
                )}
                {!preco && (
                  <button
                    type="button"
                    onClick={() => setPrecoTexto(paraTexto(separado, 2))}
                    className="font-medium text-primary hover:underline"
                  >
                    Usar este preço
                  </button>
                )}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">
                Descontados na venda:{" "}
                <span className="text-foreground">
                  imposto {formatarPercentual(taxas.imposto)} · maquineta{" "}
                  {formatarPercentual(taxas.taxaCredito)}
                </span>
                {!mesmasTaxas(taxas, taxasPadrao) && (
                  <span className="ml-1.5 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                    só nesta simulação
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setModal("taxas")}
                className="font-medium text-primary hover:underline"
              >
                Alterar taxas
              </button>
            </div>
            {!pronto && (
              <p className="text-center text-xs text-muted-foreground">
                {itens.length === 0
                  ? "Adicione ao menos um item ao combo para ver o resultado."
                  : "Informe o preço para ver o resultado."}
              </p>
            )}
          </section>
        </div>

        {/* Resultado */}
        <div className="flex flex-col gap-6">
          {!resultado ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <TrendingUp className="size-6" />
              </span>
              <p className="font-semibold">O resultado aparece aqui</p>
              <p className="max-w-xs text-sm text-muted-foreground">
                Monte o combo e informe o preço para ver quanto sobra em cada venda.
              </p>
            </div>
          ) : (
            <>
              <CardResultado
                r={resultado}
                margemMeta={margemMeta}
                onUsarPreco={(v) => setPrecoTexto(paraTexto(v, 2))}
              />
              <CardDinheiro r={resultado} />
              <CardApps r={resultado} />
              <CardGuardar
                key={simId ?? "nova"}
                r={resultado}
                simId={simId}
                nome={nome}
                onNome={setNome}
                itens={itens}
                catalogo={porId}
                taxas={taxas}
                taxasPadrao={taxasPadrao}
                negocio={negocio}
                margemMeta={margemMeta}
                onSalva={(id, n) => {
                  setSimId(id);
                  setNome(n);
                }}
              />
            </>
          )}
        </div>
      </div>

      {modal === "produto" && (
        <ModalProduto
          catalogo={catalogo}
          noCombo={noCombo}
          onAdicionar={(p) => {
            adicionarProduto(p);
            notificar.sucesso("Adicionado ao combo", p.nome);
          }}
          onFechar={() => setModal(null)}
        />
      )}
      {modal === "industrializado" && (
        <ModalIndustrializado
          onAdicionar={(d) => {
            setItens((a) => [
              ...a,
              { chave: novaChave(), tipo: "industrializado", nome: d.nome, custo: d.custo, quantidade: 1 },
            ]);
            setModal(null);
          }}
          onFechar={() => setModal(null)}
        />
      )}
      {modal === "taxas" && (
        <ModalTaxas
          taxas={taxas}
          padrao={taxasPadrao}
          onSalvar={(t) => {
            setTaxas(t);
            setModal(null);
          }}
          onFechar={() => setModal(null)}
        />
      )}
      {modal === "salvas" && (
        <ModalSalvas
          salvas={salvas}
          atual={simId}
          onAbrir={abrir}
          onExcluida={(id) => {
            setExcluidas((e) => new Set(e).add(id));
            if (id === simId) setSimId(null);
          }}
          onFechar={() => setModal(null)}
        />
      )}
    </>
  );
}

// ------------------------------------------------------------ Item do combo

function LinhaItem({
  item,
  catalogo,
  onMais,
  onMenos,
  onRemover,
}: {
  item: ItemCombo;
  catalogo: Map<string, ProdutoCatalogo>;
  onMais: () => void;
  onMenos: () => void;
  onRemover: () => void;
}) {
  const d = dadosDoItem(item, catalogo);
  const Icone = item.tipo === "produto" ? Package : ShoppingCart;
  return (
    <li className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icone className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{d?.nome ?? "Produto excluído"}</p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          {d ? (
            <>
              {formatarMoeda(d.custo)} cada ·{" "}
              {item.tipo === "produto" ? "do catálogo" : "industrializado"}
              {item.tipo === "produto" && (
                <Info
                  className="size-3.5"
                  aria-label="Custo de fabricação da ficha técnica, com a parte dos custos fixos"
                >
                  <title>Custo de fabricação da ficha técnica, com a parte dos custos fixos</title>
                </Info>
              )}
            </>
          ) : (
            "Não está mais no catálogo: remova do combo."
          )}
        </p>
      </div>
      <div className="flex items-center rounded-lg border">
        <button
          type="button"
          onClick={onMenos}
          disabled={item.quantidade <= 1}
          aria-label="Diminuir quantidade"
          className="flex size-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <Minus className="size-4" />
        </button>
        <span className="w-8 text-center text-sm font-medium tabular-nums" aria-live="polite">
          {item.quantidade}
        </span>
        <button
          type="button"
          onClick={onMais}
          disabled={item.quantidade >= 999}
          aria-label="Aumentar quantidade"
          className="flex size-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <Plus className="size-4" />
        </button>
      </div>
      <span className="w-24 text-right font-semibold tabular-nums">
        {formatarMoeda((d?.custo ?? 0) * item.quantidade)}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemover}
        aria-label={`Remover ${d?.nome ?? "item"} do combo`}
        title="Remover"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 />
      </Button>
    </li>
  );
}

// ------------------------------------------------------------ Resultado

function CardResultado({
  r,
  margemMeta,
  onUsarPreco,
}: {
  r: ResultadoSimulacao;
  margemMeta: number;
  onUsarPreco: (v: number) => void;
}) {
  const prejuizo = r.sobra < 0;
  const nivel = classificarMargem(r.margem * 100);
  const abaixoDaMeta = r.margem < margemMeta;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Resultado</h2>
        {prejuizo ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-0.5 text-sm font-medium text-destructive">
            <span className="size-1.5 rounded-full bg-destructive" aria-hidden />
            Prejuízo
          </span>
        ) : (
          <span className={cn("rounded-full px-2.5 py-0.5 text-sm font-medium", nivel.classe)}>
            Margem {nivel.rotulo.toLowerCase()}
          </span>
        )}
      </div>
      <div>
        <p className="text-sm text-muted-foreground">Sobra por combo</p>
        <p
          className={cn(
            "text-3xl font-bold tracking-tight tabular-nums",
            prejuizo ? "text-destructive" : "text-success",
          )}
        >
          {formatarMoeda(r.sobra)}
        </p>
        <p className="mt-1 text-sm">
          <strong className="tabular-nums">{formatarPercentual(r.margem)}</strong> de margem sobre o
          preço <span className="text-muted-foreground">(a mesma conta da ficha técnica)</span>
        </p>
      </div>
      {(prejuizo || abaixoDaMeta) && (
        <div
          className={cn(
            "flex flex-col gap-2 rounded-xl px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
            prejuizo ? "bg-destructive/10" : "bg-highlight-soft",
          )}
        >
          <p>
            <strong className="block">
              {prejuizo
                ? "Nesse preço você paga para vender."
                : `Abaixo da sua meta de ${formatarPercentual(margemMeta, 0)}.`}
            </strong>
            {r.precoMeta !== null
              ? `Para ter ${formatarPercentual(margemMeta, 0)} de margem, venda a ${formatarMoeda(r.precoMeta)}.`
              : "Com essas taxas, a meta de margem não é possível."}
          </p>
          {r.precoMeta !== null && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0 bg-card"
              onClick={() => onUsarPreco(r.precoMeta!)}
            >
              <Sparkles data-icon="inline-start" />
              Usar este preço
            </Button>
          )}
        </div>
      )}
      {!prejuizo && !abaixoDaMeta && (
        <p className="rounded-xl bg-success/10 px-4 py-3 text-sm text-success">
          Acima da sua meta de {formatarPercentual(margemMeta, 0)} de margem. Boa promoção!
        </p>
      )}
    </section>
  );
}

function CardDinheiro({ r }: { r: ResultadoSimulacao }) {
  // Partes do preço, na ordem fixa das séries (validadas para daltonismo).
  const partes = [
    { rotulo: "Produção dos produtos", valor: r.custoProdutos, cor: "bg-serie-1" },
    { rotulo: "Embalagens", valor: r.embalagens, cor: "bg-serie-2" },
    { rotulo: "Itens industrializados", valor: r.industrializados, cor: "bg-serie-3" },
    { rotulo: `Imposto (${formatarPercentual(r.preco ? r.imposto / r.preco : 0)})`, valor: r.imposto, cor: "bg-serie-4" },
    {
      rotulo: `Maquineta (${formatarPercentual(r.preco ? r.taxaCredito / r.preco : 0)})`,
      valor: r.taxaCredito,
      cor: "bg-serie-5",
    },
  ].filter((p) => p.valor > 0);
  // No prejuízo os gastos passam do preço: a barra usa o total gasto como 100%.
  const base = Math.max(r.preco, r.custoTotal + r.imposto + r.taxaCredito);
  const prejuizo = r.sobra < 0;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold">Para onde vai o dinheiro do combo</h2>
        <p className="text-sm text-muted-foreground">
          De {formatarMoeda(r.preco)} cobrados do cliente
        </p>
      </div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {partes.map((p) => (
          <span key={p.rotulo} className={cn("h-full", p.cor)} style={{ width: `${(p.valor / base) * 100}%` }} />
        ))}
        {!prejuizo && r.sobra > 0 && (
          <span className="h-full bg-success" style={{ width: `${(r.sobra / base) * 100}%` }} />
        )}
      </div>
      <ul className="divide-y text-sm">
        {partes.map((p) => (
          <li key={p.rotulo} className="flex items-center gap-3 py-2.5">
            <span className={cn("size-2.5 shrink-0 rounded-full", p.cor)} aria-hidden />
            <span className="flex-1">{p.rotulo}</span>
            <span className="w-14 text-right text-muted-foreground tabular-nums">
              {formatarPercentual(p.valor / r.preco, 0)}
            </span>
            <span className="w-24 text-right font-medium tabular-nums">−{formatarMoeda(p.valor)}</span>
          </li>
        ))}
        <li className="flex items-center gap-3 py-2.5 font-semibold">
          <span
            className={cn("size-2.5 shrink-0 rounded-full", prejuizo ? "bg-destructive" : "bg-success")}
            aria-hidden
          />
          <span className="flex-1">Sobra para você</span>
          <span className="w-14 text-right text-muted-foreground tabular-nums">
            {formatarPercentual(r.margem, 0)}
          </span>
          <span
            className={cn("w-24 text-right tabular-nums", prejuizo ? "text-destructive" : "text-success")}
          >
            {formatarMoeda(r.sobra)}
          </span>
        </li>
      </ul>
    </section>
  );
}

function CardApps({ r }: { r: ResultadoSimulacao }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold">Preço nos apps de entrega</h2>
        <p className="text-sm text-muted-foreground">
          Para cobrir a taxa de cada app, como na ficha técnica.
        </p>
      </div>
      {r.apps.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum app cadastrado. Cadastre as taxas dos apps em Dados de entrada.
        </p>
      ) : (
        <ul className="divide-y">
          {r.apps.map((a) => (
            <li key={a.nome} className="flex items-center gap-3 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-bold uppercase">
                {a.nome.slice(0, 2)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{a.nome}</p>
                <p className="text-xs text-muted-foreground">taxa de {formatarPercentual(a.taxa)}</p>
              </div>
              <span className="font-semibold tabular-nums">{formatarMoeda(a.preco)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ------------------------------------------------------------ Guardar e compartilhar

function CardGuardar({
  r,
  simId,
  nome,
  onNome,
  itens,
  catalogo,
  taxas,
  taxasPadrao,
  negocio,
  margemMeta,
  onSalva,
}: {
  r: ResultadoSimulacao;
  simId: string | null;
  nome: string;
  onNome: (n: string) => void;
  itens: ItemCombo[];
  catalogo: Map<string, ProdutoCatalogo>;
  taxas: Taxas;
  taxasPadrao: Taxas;
  negocio: string;
  margemMeta: number;
  onSalva: (id: string, nome: string) => void;
}) {
  const [salvando, iniciar] = useTransition();
  const [gerando, iniciarArquivo] = useTransition();

  function salvar() {
    const n = nome.trim() || nomePadrao();
    const padrao = mesmasTaxas(taxas, taxasPadrao);
    iniciar(async () => {
      const res = await salvarSimulacao({
        id: simId,
        nome: n,
        itens: itens.map((i) =>
          i.tipo === "produto"
            ? { tipo: i.tipo, fichaId: i.fichaId, quantidade: i.quantidade }
            : { tipo: i.tipo, nome: i.nome, custo: i.custo, quantidade: i.quantidade },
        ),
        preco: r.preco,
        imposto: padrao ? null : taxas.imposto,
        taxaCredito: padrao ? null : taxas.taxaCredito,
      });
      if (!res.ok) return void notificar.erro("Não foi possível salvar", res.mensagem);
      onSalva(res.id, n);
      notificar.sucesso(simId ? "Simulação atualizada" : "Simulação salva", n);
    });
  }

  function texto() {
    const linhas = itens.map((i) => {
      const d = dadosDoItem(i, catalogo);
      return `• ${i.quantidade}x ${d?.nome ?? "Produto excluído"}`;
    });
    return [
      `*${nome.trim() || "Simulação de promoção"}*${negocio ? ` (${negocio})` : ""}`,
      "",
      ...linhas,
      "",
      `Preço do combo: ${formatarMoeda(r.preco)}`,
      `Custo: ${formatarMoeda(r.custoTotal)}`,
      `Sobra por combo: ${formatarMoeda(r.sobra)} (${formatarPercentual(r.margem)} de margem)`,
      ...(r.apps.length
        ? ["", "Nos apps:", ...r.apps.map((a) => `• ${a.nome}: ${formatarMoeda(a.preco)}`)]
        : []),
      "",
      "Simulado no foodlilly",
    ].join("\n");
  }

  const titulo = () => nome.trim() || "Simulação de promoção";

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto());
      notificar.sucesso("Resumo copiado", "Cole onde quiser.");
    } catch {
      notificar.erro("Não foi possível copiar", "Tente de novo.");
    }
  }

  /** Abre o compartilhar do aparelho (WhatsApp, e-mail...); sem ele, copia o resumo. */
  async function enviar() {
    if (!navigator.share) {
      await copiar();
      return;
    }
    try {
      await navigator.share({ title: titulo(), text: texto() });
    } catch (erro) {
      // Fechar o compartilhar sem escolher não é erro.
      if ((erro as Error)?.name !== "AbortError") await copiar();
    }
  }

  function baixar(formato: "pdf" | "excel") {
    const dados = {
      nome: titulo(),
      negocio,
      itens: itens.flatMap((i) => {
        const d = dadosDoItem(i, catalogo);
        return d
          ? [{ nome: d.nome, tipo: i.tipo, quantidade: i.quantidade, custo: d.custo }]
          : [];
      }),
      r,
      taxas,
      margemMeta,
    };
    iniciarArquivo(async () => {
      try {
        if (formato === "pdf") await baixarPdfSimulacao(dados);
        else await baixarExcelSimulacao(dados);
      } catch (erro) {
        console.error("Erro ao gerar arquivo", erro);
        notificar.erro("Não foi possível gerar o arquivo", "Tente de novo.");
      }
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Guardar esta simulação</h2>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="simulador-nome" className="text-sm font-medium">
          Nome
        </label>
        <Input
          id="simulador-nome"
          value={nome}
          maxLength={80}
          onChange={(e) => onNome(e.target.value)}
          placeholder="Ex.: Combo Dia das Mães"
          className="h-11"
        />
        <p className="text-xs text-muted-foreground">
          Sem nome, salva com a data e a hora (ex.: {nomePadraoExemplo}).
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button size="lg" className="h-11" disabled={salvando} onClick={salvar}>
          {salvando ? (
            <LoaderCircle className="animate-spin" data-icon="inline-start" />
          ) : (
            <Save data-icon="inline-start" />
          )}
          {simId ? "Salvar alterações" : "Salvar"}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="lg" className="h-11" disabled={gerando} />}
          >
            {gerando ? (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            ) : (
              <Share2 data-icon="inline-start" />
            )}
            Compartilhar
            <ChevronDown data-icon="inline-end" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={copiar}>
              <Copy />
              Copiar resumo
            </DropdownMenuItem>
            <DropdownMenuItem onClick={enviar}>
              <Smartphone />
              Enviar pelo aparelho
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Baixar arquivo</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => baixar("pdf")}>
                <FileText />
                PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => baixar("excel")}>
                <FileSpreadsheet />
                Excel
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </section>
  );
}

const nomePadraoExemplo = "Simulacao_10122026_1157";
