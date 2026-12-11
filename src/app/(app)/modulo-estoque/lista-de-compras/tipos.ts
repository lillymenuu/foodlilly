/**
 * Lista de compras (servidor e navegador).
 *
 * - Sugestão: insumos do estoque em Crítico ou Atenção. Falta = ponto de pedido (ou mínimo) − saldo.
 * - Compra em embalagens do cadastro do insumo (volume e preço do Precificar):
 *   embalagens = ⌈falta ÷ volume⌉; estimado = embalagens × preço da embalagem.
 *   Sem limites definidos (só zerado), sugere 1 embalagem e avisa.
 * - Escolhas do cliente (gravadas): comprado, quantidade ajustada, removido, incluído, avulsos.
 */
import {
  formatarQtd,
  situacaoDe,
  situacaoFicha,
  unidadeCurta,
  type CadastroEstoque,
  type Unidade,
} from "../_comum/tipos";

/** Insumo do Precificar com o estoque (se tiver cadastro). */
export type InsumoCompra = {
  insumoId: string;
  nome: string;
  categoria: string;
  unidade: Unidade;
  /** Embalagem do cadastro: volume (na unidade) e preço pago por ela. */
  volume: number;
  preco: number;
  cadastro: CadastroEstoque | null;
};

/** Escolha gravada (linha de `lista_compras_itens`). */
export type EscolhaLista = {
  id: string;
  insumoId: string | null;
  nome: string | null;
  detalhe: string | null;
  embalagens: number | null;
  comprado: boolean;
  removido: boolean;
  incluido: boolean;
};

export type Motivo = "critico" | "atencao" | "incluido";

export type ItemLista = {
  chave: string;
  /** null = item avulso. */
  insumo: InsumoCompra | null;
  escolhaId: string | null;
  nome: string;
  categoria: string;
  motivo: Motivo | "avulso";
  /** Quanto falta para o ponto de pedido (na unidade); null sem limites. */
  falta: number | null;
  /** Embalagens a comprar (a escolhida ou a sugerida). */
  embalagens: number;
  sugeridas: number;
  ajustado: boolean;
  /** Quantidade na unidade do insumo (embalagens × volume). */
  quantidade: number | null;
  estimado: number | null;
  comprado: boolean;
  /** Item avulso: quantidade livre. */
  detalhe: string | null;
  semLimites: boolean;
};

export type Lista = {
  itens: ItemLista[];
  /** Sugeridos que o cliente tirou da lista. */
  removidos: ItemLista[];
  total: number;
  comprados: number;
  totalComprados: number;
};

const EPS = 1e-9;

/** "1 kg", "395 g", "12 un.", "1,5 l". */
export function textoEmbalagem(volume: number, u: Unidade) {
  if (u === "g" && volume >= 1000) return `${formatarQtd(volume / 1000)} kg`;
  if (u === "ml" && volume >= 1000) return `${formatarQtd(volume / 1000)} l`;
  return `${formatarQtd(volume)} ${unidadeCurta(u)}`;
}

/** "2 × 1 kg" (ou "2 un." quando a embalagem é 1 unidade). */
export function textoCompra(embalagens: number, volume: number, u: Unidade) {
  if (volume <= 0) return `${formatarQtd(embalagens)} ${unidadeCurta(u)}`;
  if (u === "unidade" && volume === 1) return `${formatarQtd(embalagens)} un.`;
  return `${formatarQtd(embalagens)} × ${textoEmbalagem(volume, u)}`;
}

/** Quantidade na unidade, em texto curto ("1.350 g", "2,5 kg"). */
export function textoQuantidade(q: number, u: Unidade) {
  return u === "g" || u === "ml" ? textoEmbalagem(q, u) : `${formatarQtd(q)} ${unidadeCurta(u)}`;
}

export function montarLista(insumos: InsumoCompra[], escolhas: EscolhaLista[]): Lista {
  const porInsumo = new Map(escolhas.filter((e) => e.insumoId).map((e) => [e.insumoId!, e]));
  const itens: ItemLista[] = [];
  const removidos: ItemLista[] = [];

  for (const i of insumos) {
    const e = porInsumo.get(i.insumoId);
    const c = i.cadastro;
    const situacao = c ? situacaoDe(c) : null;
    const precisa = situacao === "critico" || situacao === "atencao";
    if (!precisa && !e?.incluido) continue;

    const meta = c ? (c.pontoPedido ?? c.minimo) : null;
    const falta = precisa && meta != null ? Math.max(0, meta - (c?.quantidade ?? 0)) : null;
    const porEmbalagem = i.volume > 0 ? i.volume : 1;
    const sugeridas = falta != null && falta > EPS ? Math.ceil(falta / porEmbalagem - EPS) : 1;
    const embalagens = e?.embalagens ?? sugeridas;
    const item: ItemLista = {
      chave: `i:${i.insumoId}`,
      insumo: i,
      escolhaId: e?.id ?? null,
      nome: i.nome,
      categoria: i.categoria,
      motivo: precisa ? (situacao as "critico" | "atencao") : "incluido",
      falta,
      embalagens,
      sugeridas,
      ajustado: e?.embalagens != null,
      quantidade: embalagens * porEmbalagem,
      estimado: i.volume > 0 ? embalagens * i.preco : null,
      comprado: e?.comprado ?? false,
      detalhe: null,
      semLimites: precisa && meta == null,
    };
    if (e?.removido && !e.incluido) removidos.push(item);
    else itens.push(item);
  }

  for (const e of escolhas) {
    if (e.insumoId || !e.nome) continue;
    itens.push({
      chave: `a:${e.id}`,
      insumo: null,
      escolhaId: e.id,
      nome: e.nome,
      categoria: "Outros itens",
      motivo: "avulso",
      falta: null,
      embalagens: 0,
      sugeridas: 0,
      ajustado: false,
      quantidade: null,
      estimado: null,
      comprado: e.comprado,
      detalhe: e.detalhe,
      semLimites: false,
    });
  }

  const ordem: Record<ItemLista["motivo"], number> = { critico: 0, atencao: 1, incluido: 2, avulso: 3 };
  itens.sort(
    (a, b) =>
      Number(a.comprado) - Number(b.comprado) ||
      ordem[a.motivo] - ordem[b.motivo] ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  );
  removidos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const total = itens.reduce((s, i) => s + (i.estimado ?? 0), 0);
  const marcados = itens.filter((i) => i.comprado);
  return {
    itens,
    removidos,
    total,
    comprados: marcados.length,
    totalComprados: marcados.reduce((s, i) => s + (i.estimado ?? 0), 0),
  };
}

/** Itens agrupados por categoria (avulsos por último), na ordem da lista. */
export function porCategoria(itens: ItemLista[]) {
  const grupos = new Map<string, ItemLista[]>();
  for (const i of itens) grupos.set(i.categoria, [...(grupos.get(i.categoria) ?? []), i]);
  return [...grupos.entries()].sort(
    (a, b) =>
      Number(a[0] === "Outros itens") - Number(b[0] === "Outros itens") || a[0].localeCompare(b[0], "pt-BR"),
  );
}

/** Preparação ou produto abaixo do mínimo (aba Para produzir). */
export type FichaProduzir = {
  fichaId: string;
  nome: string;
  categoria: string;
  tipo: "preparacao" | "produto";
  saldo: number;
  meta: number | null;
  falta: number | null;
  situacao: "critico" | "atencao";
};

export function paraProduzir(
  fichas: { fichaId: string; nome: string; categoria: string; tipo: "preparacao" | "produto"; cadastro: CadastroEstoque | null }[],
): FichaProduzir[] {
  const lista: FichaProduzir[] = [];
  for (const f of fichas) {
    if (!f.cadastro) continue;
    const s = situacaoFicha(f.cadastro);
    // Zerada sem limites fica "Sem estoque" (normal: produz quando precisar); só entra com mínimo.
    const zeradaComLimite =
      f.cadastro.quantidade <= 0 && (f.cadastro.minimo != null || f.cadastro.pontoPedido != null);
    const situacao = s === "critico" || s === "atencao" ? s : zeradaComLimite ? "critico" : null;
    if (!situacao) continue;
    const meta = f.cadastro.pontoPedido ?? f.cadastro.minimo;
    lista.push({
      fichaId: f.fichaId,
      nome: f.nome,
      categoria: f.categoria,
      tipo: f.tipo,
      saldo: f.cadastro.quantidade,
      meta,
      falta: meta != null ? Math.max(0, meta - f.cadastro.quantidade) : null,
      situacao,
    });
  }
  return lista.sort(
    (a, b) =>
      Number(a.situacao !== "critico") - Number(b.situacao !== "critico") || a.nome.localeCompare(b.nome, "pt-BR"),
  );
}

/** Texto para mandar pelo WhatsApp (os que faltam comprar; marcados com ✅). */
export function textoWhatsapp(lista: Lista, negocio: string) {
  const linhas = [`*Lista de compras${negocio ? ` · ${negocio}` : ""}*`, ""];
  for (const [categoria, itens] of porCategoria(lista.itens)) {
    linhas.push(`*${categoria}*`);
    for (const i of itens) {
      const qtd = i.insumo ? textoCompra(i.embalagens, i.insumo.volume, i.insumo.unidade) : (i.detalhe ?? "");
      linhas.push(`${i.comprado ? "✅" : "▫️"} ${i.nome}${qtd ? ` — ${qtd}` : ""}`);
    }
    linhas.push("");
  }
  if (lista.total > 0)
    linhas.push(`Estimado: ${lista.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`);
  return linhas.join("\n").trim();
}
