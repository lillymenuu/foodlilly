/**
 * Simulador de promoções: quanto sobra de um combo vendido por um preço.
 * Mesma regra da ficha técnica: preço = custo de fabricação ÷ (1 − margem − imposto − taxa),
 * então a margem que um preço dá é a sobra ÷ preço.
 */

/** Produto do catálogo (ficha de produto), com os custos de 1 unidade. */
export type ProdutoCatalogo = {
  id: string;
  nome: string;
  categoria: string;
  /** Custo de fabricação de 1 unidade (com a parte dos custos fixos), como na ficha. */
  custo: number;
  /** Parte do custo que é embalagem. */
  embalagem: number;
  /** Embalagem repassada ao cliente na ficha: margem dela (0 a 1); null = com a margem do produto. */
  margemEmbalagemRepassada: number | null;
  /** Preço de venda calculado na ficha, quando há. */
  preco: number | null;
};

/** Item do combo como fica na tela. */
export type ItemCombo =
  | { chave: string; tipo: "produto"; fichaId: string; quantidade: number }
  | {
      chave: string;
      tipo: "industrializado";
      nome: string;
      custo: number;
      quantidade: number;
    };

export type Taxas = { imposto: number; taxaCredito: number };

export type ResultadoSimulacao = {
  /** Produção dos produtos (sem as embalagens). */
  custoProdutos: number;
  embalagens: number;
  industrializados: number;
  custoTotal: number;
  preco: number;
  imposto: number;
  taxaCredito: number;
  sobra: number;
  /** Sobra ÷ preço (a margem da ficha). */
  margem: number;
  /**
   * Preço para chegar na margem meta (null quando meta + taxas >= 100%).
   * Embalagem repassada na ficha entra como lá: custo ÷ (1 − imposto − taxa − margem dela).
   */
  precoMeta: number | null;
  apps: { nome: string; taxa: number; preco: number }[];
};

/** Custo, nome e embalagem de 1 unidade de um item (null se o produto sumiu do catálogo). */
export function dadosDoItem(item: ItemCombo, catalogo: Map<string, ProdutoCatalogo>) {
  if (item.tipo === "industrializado")
    return {
      nome: item.nome,
      custo: item.custo,
      embalagem: 0,
      margemEmbalagemRepassada: null,
    };
  const p = catalogo.get(item.fichaId);
  return p
    ? {
        nome: p.nome,
        custo: p.custo,
        embalagem: p.embalagem,
        margemEmbalagemRepassada: p.margemEmbalagemRepassada,
      }
    : null;
}

export function custoDoCombo(itens: ItemCombo[], catalogo: Map<string, ProdutoCatalogo>) {
  return itens.reduce((s, i) => s + (dadosDoItem(i, catalogo)?.custo ?? 0) * i.quantidade, 0);
}

export function simular(
  itens: ItemCombo[],
  catalogo: Map<string, ProdutoCatalogo>,
  preco: number,
  taxas: Taxas,
  margemMeta: number,
  apps: { nome: string; taxa: number }[],
): ResultadoSimulacao {
  let custoProdutos = 0;
  let embalagens = 0;
  let industrializados = 0;
  // Preço meta: embalagens repassadas somam à parte, cada uma com a margem dela.
  let custoComMeta = 0;
  let precoRepassado = 0;
  let repasseValido = true;
  for (const i of itens) {
    const d = dadosDoItem(i, catalogo);
    if (!d) continue;
    if (i.tipo === "industrializado") {
      industrializados += d.custo * i.quantidade;
      custoComMeta += d.custo * i.quantidade;
      continue;
    }
    embalagens += d.embalagem * i.quantidade;
    custoProdutos += (d.custo - d.embalagem) * i.quantidade;
    if (d.margemEmbalagemRepassada === null) {
      custoComMeta += d.custo * i.quantidade;
    } else {
      custoComMeta += (d.custo - d.embalagem) * i.quantidade;
      const divisor =
        1 - d.margemEmbalagemRepassada - taxas.imposto - taxas.taxaCredito;
      if (divisor > 0.0001)
        precoRepassado += (d.embalagem * i.quantidade) / divisor;
      else if (d.embalagem > 0) repasseValido = false;
    }
  }
  const custoTotal = custoProdutos + embalagens + industrializados;
  const imposto = preco * taxas.imposto;
  const taxaCredito = preco * taxas.taxaCredito;
  const sobra = preco - custoTotal - imposto - taxaCredito;
  const divisorMeta = 1 - margemMeta - taxas.imposto - taxas.taxaCredito;

  return {
    custoProdutos,
    embalagens,
    industrializados,
    custoTotal,
    preco,
    imposto,
    taxaCredito,
    sobra,
    margem: preco > 0 ? sobra / preco : 0,
    precoMeta:
      divisorMeta > 0.0001 && repasseValido
        ? custoComMeta / divisorMeta + precoRepassado
        : null,
    // Mesmo cálculo da ficha para os apps: preço ÷ (1 − taxa do app).
    apps: apps.map((a) => ({
      ...a,
      preco: a.taxa > 0 && a.taxa < 1 ? preco / (1 - a.taxa) : preco,
    })),
  };
}

/** "Simulacao_10122026_1157" (data e hora de Brasília). */
export function nomePadrao(agora = new Date()) {
  const p = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(agora);
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `Simulacao_${v("day")}${v("month")}${v("year")}_${v("hour")}${v("minute")}`;
}
