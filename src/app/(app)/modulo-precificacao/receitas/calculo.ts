/**
 * Motor de cálculo das fichas técnicas (receitas e produtos).
 * Usado no servidor (listas, fichas) e no navegador (cálculo ao vivo na edição).
 *
 * Fórmulas (conferidas com fichas reais):
 * - Mão de obra: salário ÷ (dias/mês × horas/dia × 60) × minutos
 * - Equipamento elétrico: kW × horas × R$/kWh; a gás: kg/h × horas × (R$ botijão ÷ kg)
 * - Insumo: quantidade × custo real da unidade (já com a perda)
 * - Receita/produto vinculado: gramas usadas ÷ peso total da ficha × custo total dela
 * - CMV: só ingredientes (sem embalagens), inclusive os das fichas vinculadas
 * - Produto:
 *   fabricação = custo/porção × (1 + % de custo fixo do Custeio)
 *   preço = fabricação ÷ (1 − margem − imposto − taxa do cartão)
 *   revenda = fabricação ÷ (1 − margem de revenda − imposto)
 *   marketplace = preço ÷ (1 − taxa do app)
 *   Embalagem (só a da própria ficha):
 *   - fora do preço: sai do custo (venda no balcão sem cobrar a embalagem);
 *   - com a margem do produto (padrão): entra no custo como os demais itens;
 *   - repassada: sai do custo do produto e volta somada ao preço como
 *     embalagem ÷ (1 − imposto − taxa do cartão − margem da embalagem).
 */

export type TipoFicha = "massa" | "recheio" | "produto";
export type TipoItem =
  | "ingrediente"
  | "embalagem"
  | "receita"
  | "produto"
  | "mao_obra"
  | "equipamento";

export type CobrancaEmbalagem = "margem" | "repassar";

export type ItemFicha = {
  tipo: TipoItem;
  refId: string;
  quantidade: number;
  /** Receita/produto vinculado em unidades (rendimento da ficha), não em gramas. */
  emUnidades?: boolean;
};

export type FichaBase = {
  id: string;
  tipo: TipoFicha;
  nome: string;
  categoriaId: string | null;
  rendimento: number;
  pesoTotalG: number | null;
  tempoPreparoMin: number | null;
  margem: number | null;
  margemRevenda: number | null;
  /** Produtos: preço de venda escolhido pelo negócio; nulo = o calculado. */
  precoFinal?: number | null;
  embalagemNoPreco: boolean;
  embalagemCobranca: CobrancaEmbalagem;
  /** Margem sobre a embalagem repassada (%). */
  margemEmbalagem: number;
  favorito: boolean;
  modoPreparo: string[];
  /** Endereço público da foto (R2); nulo = sem foto. */
  foto?: string | null;
  itens: ItemFicha[];
  atualizadoEm: string;
};

export type InsumoRef = {
  id: string;
  nome: string;
  unidade: string;
  categoria: string;
  embalagem: boolean;
  /** Custo real por unidade do insumo (g, ml, un...), já com a perda. */
  custoUnitario: number;
};
export type FuncionarioRef = { id: string; nome: string; custoMinuto: number };
export type EquipamentoRef = {
  id: string;
  nome: string;
  detalhe: string;
  custoMinuto: number;
};

export type Parametros = {
  /** Custos fixos ÷ receita bruta (Custeio), 0 a 1. */
  aliquotaFixa: number;
  imposto: number;
  taxaCredito: number;
  apps: { nome: string; taxa: number }[];
  margemRevendaPadrao: number;
};

export type Contexto = {
  insumos: Map<string, InsumoRef>;
  funcionarios: Map<string, FuncionarioRef>;
  equipamentos: Map<string, EquipamentoRef>;
  parametros: Parametros;
};

/** Custo e CMV totais + peso de uma ficha, para quem a usa como ingrediente. */
export type ResumoRef = {
  nome: string;
  tipo: TipoFicha;
  custoTotal: number;
  cmvTotal: number;
  pesoTotalG: number | null;
  rendimento: number;
};

/**
 * Parte da ficha vinculada usada pelo item (1 = ela inteira), ou null sem como calcular.
 * Em unidades: quantidade ÷ rendimento; em gramas: quantidade ÷ peso total.
 */
export function fracaoDaRef(
  item: Pick<ItemFicha, "quantidade" | "emUnidades">,
  ref: { pesoTotalG: number | null; rendimento: number },
) {
  if (item.emUnidades)
    return ref.rendimento > 0 ? item.quantidade / ref.rendimento : null;
  return ref.pesoTotalG ? item.quantidade / ref.pesoTotalG : null;
}

/** Peso de 1 unidade da ficha (peso total ÷ rendimento), quando há peso total. */
export function gramasPorUnidadeFicha(ref: {
  pesoTotalG: number | null;
  rendimento: number;
}) {
  return ref.pesoTotalG && ref.rendimento > 0
    ? ref.pesoTotalG / ref.rendimento
    : null;
}

export type ItemCalculado = ItemFicha & {
  nome: string;
  detalhe: string;
  custo: number;
  valido: boolean;
};

export type Preco = {
  fabricacao: number;
  preco: number;
  lucro: number;
  revenda: number;
  marketplace: { nome: string; preco: number }[];
  precoKg: number | null;
  cmvPct: number;
  /** Custo da embalagem por unidade (só a da própria ficha). */
  embalagem: number;
  /** Como a embalagem entra no preço. */
  embalagemModo: "fora" | "margem" | "repassar";
  /** Parte do preço que é a embalagem repassada (0 nos outros modos). */
  precoEmbalagem: number;
  /** false quando margem + impostos + taxas >= 100%. */
  valido: boolean;
};

export type Resultado = {
  custos: Record<TipoItem, number>;
  custoTotal: number;
  cmvTotal: number;
  custoPorcao: number;
  cmvPorcao: number;
  custoKg: number | null;
  pesoPorcaoG: number | null;
  itens: ItemCalculado[];
  preco: Preco | null;
};

const ZERO: Record<TipoItem, number> = {
  ingrediente: 0,
  embalagem: 0,
  receita: 0,
  produto: 0,
  mao_obra: 0,
  equipamento: 0,
};

const UNIDADE_CURTA: Record<string, string> = { unidade: "un." };
const qtd = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/** Calcula uma ficha. `refs` dá o resumo das fichas vinculadas (já calculadas). */
export function calcularFicha(
  ficha: Pick<
    FichaBase,
    "tipo" | "rendimento" | "pesoTotalG" | "margem" | "margemRevenda" | "itens"
  > &
    Partial<ConfigEmbalagem>,
  ctx: Contexto,
  refs: (id: string) => ResumoRef | undefined,
): Resultado {
  const custos = { ...ZERO };
  let cmvTotal = 0;

  const itens: ItemCalculado[] = ficha.itens.map((item) => {
    let nome = "Item removido";
    let detalhe = "";
    let custo = 0;
    let valido = false;

    if (item.tipo === "ingrediente" || item.tipo === "embalagem") {
      const insumo = ctx.insumos.get(item.refId);
      if (insumo) {
        nome = insumo.nome;
        detalhe = `${qtd(item.quantidade)} ${UNIDADE_CURTA[insumo.unidade] ?? insumo.unidade}`;
        custo = item.quantidade * insumo.custoUnitario;
        // CMV só com ingredientes (embalagem entra no custo, não no CMV), como na referência.
        if (item.tipo === "ingrediente") cmvTotal += custo;
        valido = true;
      }
    } else if (item.tipo === "receita" || item.tipo === "produto") {
      const ref = refs(item.refId);
      if (ref) {
        nome = ref.nome;
        const porUn = gramasPorUnidadeFicha(ref);
        detalhe = item.emUnidades
          ? `${qtd(item.quantidade)} un.${porUn ? ` (≈ ${qtd(Math.round(item.quantidade * porUn * 10) / 10)} g)` : ""}`
          : `${qtd(item.quantidade)} g`;
        const fracao = fracaoDaRef(item, ref);
        custo = ref.custoTotal * (fracao ?? 0);
        cmvTotal += ref.cmvTotal * (fracao ?? 0);
        valido = fracao !== null;
        if (fracao === null) detalhe += " · ficha sem peso total";
      }
    } else if (item.tipo === "mao_obra") {
      const f = ctx.funcionarios.get(item.refId);
      if (f) {
        nome = f.nome;
        detalhe = `${qtd(item.quantidade)} min`;
        custo = f.custoMinuto * item.quantidade;
        valido = true;
      }
    } else {
      const e = ctx.equipamentos.get(item.refId);
      if (e) {
        nome = e.nome;
        detalhe = `${qtd(item.quantidade)} min`;
        custo = e.custoMinuto * item.quantidade;
        valido = true;
      }
    }
    custos[item.tipo] += custo;
    return { ...item, nome, detalhe, custo, valido };
  });

  const custoTotal = Object.values(custos).reduce((s, v) => s + v, 0);
  const rendimento = ficha.rendimento > 0 ? ficha.rendimento : 1;
  const custoPorcao = custoTotal / rendimento;
  const cmvPorcao = cmvTotal / rendimento;
  const peso =
    ficha.pesoTotalG && ficha.pesoTotalG > 0 ? ficha.pesoTotalG : null;
  const pesoPorcaoG = peso ? peso / rendimento : null;

  return {
    custos,
    custoTotal,
    cmvTotal,
    custoPorcao,
    cmvPorcao,
    custoKg: peso ? custoTotal / (peso / 1000) : null,
    pesoPorcaoG,
    itens,
    // Só produtos têm preço de venda; receitas (massas, recheios) mostram os custos.
    preco:
      ficha.tipo === "produto"
        ? calcularPreco(
            ficha,
            custoPorcao,
            custos.embalagem / rendimento,
            cmvPorcao,
            pesoPorcaoG,
            ctx.parametros,
          )
        : null,
  };
}

type ConfigEmbalagem = Pick<
  FichaBase,
  "embalagemNoPreco" | "embalagemCobranca" | "margemEmbalagem"
>;

function calcularPreco(
  ficha: Pick<FichaBase, "margem" | "margemRevenda"> & Partial<ConfigEmbalagem>,
  custoPorcao: number,
  embalagem: number,
  cmvPorcao: number,
  pesoPorcaoG: number | null,
  p: Parametros,
): Preco {
  const margem = (ficha.margem ?? 0) / 100;
  const margemRevenda = (ficha.margemRevenda ?? p.margemRevendaPadrao) / 100;
  const modo =
    ficha.embalagemNoPreco === false
      ? "fora"
      : ficha.embalagemCobranca === "repassar"
        ? "repassar"
        : "margem";
  // Fora do preço ou repassada: a embalagem sai do custo do produto.
  const base = modo === "margem" ? custoPorcao : custoPorcao - embalagem;
  // Custo fixo entra como acréscimo sobre o custo (5,40 × 1,432 = 7,73 na referência).
  const fabricacaoProduto = base * (1 + p.aliquotaFixa);
  const divisor = 1 - margem - p.imposto - p.taxaCredito;
  const divisorRevenda = 1 - margemRevenda - p.imposto;

  // Repassada: custo + imposto + maquineta + margem da embalagem, somado ao preço.
  const margemEmb = modo === "repassar" ? (ficha.margemEmbalagem ?? 0) / 100 : 0;
  const divisorEmb = 1 - margemEmb - p.imposto - p.taxaCredito;
  const divisorEmbRevenda = 1 - margemEmb - p.imposto;
  const valido =
    divisor > 0.0001 && (modo !== "repassar" || divisorEmb > 0.0001);
  const precoProduto = valido ? fabricacaoProduto / divisor : 0;
  const precoEmbalagem =
    valido && modo === "repassar" ? embalagem / divisorEmb : 0;
  const preco = precoProduto + precoEmbalagem;
  const revendaProduto =
    divisorRevenda > 0.0001 ? fabricacaoProduto / divisorRevenda : 0;
  const revendaEmbalagem =
    modo === "repassar" && divisorEmbRevenda > 0.0001
      ? embalagem / divisorEmbRevenda
      : 0;
  return {
    // Custo de fabricação = o que a unidade custa de verdade (com a embalagem repassada).
    fabricacao: fabricacaoProduto + (modo === "repassar" ? embalagem : 0),
    preco,
    lucro: precoProduto * margem + precoEmbalagem * margemEmb,
    revenda: revendaProduto + revendaEmbalagem,
    embalagem,
    embalagemModo: modo,
    precoEmbalagem,
    marketplace: p.apps
      .filter((a) => a.taxa > 0 && a.taxa < 1)
      .map((a) => ({ nome: a.nome, preco: preco / (1 - a.taxa) })),
    precoKg: pesoPorcaoG ? preco / (pesoPorcaoG / 1000) : null,
    cmvPct: preco > 0 ? cmvPorcao / preco : 0,
    valido,
  };
}

export type NivelMargem = "ruim" | "regular" | "boa" | "otima" | "excelente";

/**
 * Classificação da margem de lucro sobre o preço:
 * abaixo de 35% Ruim · 35% a 40% Regular · 40% Boa · 60% Ótima · 90% Excelente.
 * `classe` = selo; `barra` = barra de progresso (Ótima e Excelente com brilho).
 */
export function classificarMargem(margemPct: number): {
  nivel: NivelMargem;
  rotulo: string;
  classe: string;
  barra: string;
} {
  if (margemPct >= 90)
    return {
      nivel: "excelente",
      rotulo: "Excelente",
      classe:
        "animate-brilho bg-[linear-gradient(110deg,var(--primary-strong)_35%,var(--primary)_50%,var(--primary-strong)_65%)] text-highlight",
      barra:
        "animate-brilho bg-[linear-gradient(110deg,var(--highlight-strong)_30%,var(--highlight-soft)_50%,var(--highlight-strong)_70%)] shadow-[0_0_10px_var(--highlight)]",
    };
  if (margemPct >= 60)
    return {
      nivel: "otima",
      rotulo: "Ótima",
      classe: "bg-success text-white",
      barra:
        "animate-brilho bg-[linear-gradient(110deg,var(--success)_35%,color-mix(in_oklab,var(--success)_45%,white)_50%,var(--success)_65%)]",
    };
  if (margemPct >= 40)
    return {
      nivel: "boa",
      rotulo: "Boa",
      classe: "bg-success/15 text-success",
      barra: "bg-success",
    };
  if (margemPct >= 35)
    return {
      nivel: "regular",
      rotulo: "Regular",
      classe: "bg-highlight text-highlight-foreground",
      barra: "bg-highlight",
    };
  return {
    nivel: "ruim",
    rotulo: "Ruim",
    classe: "bg-destructive/10 text-destructive",
    barra: "bg-destructive",
  };
}

/**
 * Calcula todas as fichas, resolvendo vínculos (receita dentro de receita,
 * produto dentro de produto). Vínculos circulares são ignorados com segurança.
 */
export function calcularTodas(fichas: FichaBase[], ctx: Contexto) {
  const porId = new Map(fichas.map((f) => [f.id, f]));
  const prontas = new Map<string, Resultado>();
  const emAndamento = new Set<string>();

  const resolver = (id: string): ResumoRef | undefined => {
    const f = porId.get(id);
    if (!f) return undefined;
    const r = calcular(id);
    if (!r) return undefined;
    return {
      nome: f.nome,
      tipo: f.tipo,
      custoTotal: r.custoTotal,
      cmvTotal: r.cmvTotal,
      pesoTotalG: f.pesoTotalG,
      rendimento: f.rendimento,
    };
  };

  function calcular(id: string): Resultado | undefined {
    const pronta = prontas.get(id);
    if (pronta) return pronta;
    if (emAndamento.has(id)) return undefined; // ciclo
    const f = porId.get(id);
    if (!f) return undefined;
    emAndamento.add(id);
    const r = calcularFicha(f, ctx, resolver);
    emAndamento.delete(id);
    prontas.set(id, r);
    return r;
  }

  for (const f of fichas) calcular(f.id);
  return { resultados: prontas, resolver };
}

/** Fichas que usam `id` direta ou indiretamente (não podem ser vinculadas a ela: criaria ciclo). */
export function dependentesDe(
  id: string,
  fichas: Pick<FichaBase, "id" | "itens">[],
) {
  const usadoPor = new Map<string, string[]>();
  for (const f of fichas) {
    for (const i of f.itens) {
      if (i.tipo === "receita" || i.tipo === "produto") {
        usadoPor.set(i.refId, [...(usadoPor.get(i.refId) ?? []), f.id]);
      }
    }
  }
  const resultado = new Set<string>([id]);
  const fila = [id];
  while (fila.length) {
    for (const pai of usadoPor.get(fila.shift()!) ?? []) {
      if (!resultado.has(pai)) {
        resultado.add(pai);
        fila.push(pai);
      }
    }
  }
  return resultado;
}
