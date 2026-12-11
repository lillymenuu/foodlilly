/**
 * Relatórios do estoque (servidor e navegador, sem dependências de tela).
 *
 * Cada tipo vira um `Relatorio` neutro (resumo + seções com colunas tipadas), desenhado
 * depois em PDF (`pdf.ts`) ou Excel (`excel.ts`): os dois formatos mostram os mesmos números.
 *
 * Inventário: o saldo de cada dia é reconstruído a partir do saldo atual, desfazendo as
 * movimentações registradas (entradas somam, saídas subtraem; transferência não muda o total).
 */
import {
  dataBr,
  ehEntrada,
  hojeBr,
  ROTULO_MOVIMENTO,
  SITUACOES,
  unidadeCurta,
  type Posicao,
  type Responsavel,
  type TipoMovimento,
} from "../_comum/tipos";
import { ORIGENS, type Origem } from "../posicoes/tipos";

import {
  calcularControle,
  CLASSES_ABC,
  situacaoItem,
  type ItemControle,
  type MovimentoRelatorio,
} from "./tipos";

export type TipoRelatorio =
  | "estado"
  | "inventario"
  | "movimentacoes"
  | "ajustes"
  | "compras"
  | "indicadores";

export const TIPOS_RELATORIO: {
  valor: TipoRelatorio;
  rotulo: string;
  descricao: string;
  comPeriodo: boolean;
  inclui: string[];
}[] = [
  {
    valor: "estado",
    rotulo: "Estado atual do estoque",
    descricao: "Tudo o que está guardado hoje",
    comPeriodo: false,
    inclui: [
      "Lista de todos os itens do estoque",
      "Quantidades, mínimo e ponto de pedido",
      "Custo unitário e valor de cada item",
      "Situação (crítico, atenção, adequado)",
      "Posições onde cada item está guardado",
    ],
  },
  {
    valor: "inventario",
    rotulo: "Inventário do período",
    descricao: "Saldo inicial, entradas, saídas e saldo final",
    comPeriodo: true,
    inclui: [
      "Saldo no início do período, calculado pelas movimentações",
      "Entradas e saídas do período (quantidade e valor)",
      "Saldo no fim do período e a variação",
      "Resumo do período em valores",
      "Itens sem movimentação no período",
    ],
  },
  {
    valor: "movimentacoes",
    rotulo: "Movimentações",
    descricao: "Cada entrada, saída e transferência",
    comPeriodo: true,
    inclui: [
      "Todas as movimentações do período, com lote e responsáveis",
      "Totais por item (entradas, saídas e saldo)",
      "Totais por categoria",
      "Valores movimentados no período",
    ],
  },
  {
    valor: "ajustes",
    rotulo: "Ajustes de estoque",
    descricao: "Correções de contagem, para mais e para menos",
    comPeriodo: true,
    inclui: [
      "Cada ajuste do período, com motivo e responsáveis",
      "Total ajustado para mais e para menos",
      "Saldo dos ajustes a custo",
    ],
  },
  {
    valor: "compras",
    rotulo: "Lista de compras",
    descricao: "Itens abaixo do ponto de pedido",
    comPeriodo: false,
    inclui: [
      "Só os itens que precisam de reposição, críticos primeiro",
      "Quanto comprar para voltar ao ponto de pedido",
      "Custo estimado por item e o total",
      "Instruções para usar a lista",
    ],
  },
  {
    valor: "indicadores",
    rotulo: "Indicadores e Curva ABC",
    descricao: "Os números desta tela, no período escolhido nela",
    comPeriodo: false,
    inclui: [
      "Valor, consumo, giro, cobertura, perdas e saúde",
      "Curva ABC do consumo, item a item",
      "Divisão do consumo entre as classes A, B e C",
    ],
  },
];

export type TipoColuna = "texto" | "qtd" | "moeda" | "custo" | "pct";
export type Coluna = { titulo: string; tipo: TipoColuna; largura?: number };
export type Celula = string | number | null;
export type Tom = "perigo" | "atencao" | "sucesso" | "primario";
export type Linha = { celulas: Celula[]; tom?: Tom; destaque?: number[] };
export type Secao = {
  titulo: string;
  colunas: Coluna[];
  linhas: Linha[];
  total?: Celula[];
  vazio: string;
};
export type Relatorio = {
  /** "financeiro" = Gráficos e relatórios do Financeiro (mesmos desenhos de PDF e Excel). */
  tipo: TipoRelatorio | "financeiro";
  titulo: string;
  subtitulo: string;
  resumo: { rotulo: string; valor: Celula; tipo: TipoColuna; tom?: Tom }[];
  secoes: Secao[];
  notas: string[];
  arquivo: string;
};

export type Contexto = {
  itens: ItemControle[];
  /** null = todos os estoques. */
  origem: Origem | null;
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  /** Relatórios por período. */
  inicio: string;
  fim: string;
  movimentos: MovimentoRelatorio[];
  /** Período da tela (indicadores). */
  diasTela: number;
  rotuloPeriodoTela: string;
  hoje?: string;
};

const SAIDAS: TipoMovimento[] = ["uso", "perda", "vencimento", "ajuste_saida", "consumo_producao"];
const ehSaida = (t: TipoMovimento) => SAIDAS.includes(t);

const ROTULO_ORIGEM = Object.fromEntries(ORIGENS.map((o) => [o.valor, o.rotulo])) as Record<Origem, string>;
const nomeEstoque = (o: Origem | null) =>
  o ? `Estoque de ${ORIGENS.find((x) => x.valor === o)!.plural.toLowerCase()}` : "Todos os estoques";

/** "10/11/2026 a 10/12/2026". */
export const textoPeriodo = (inicio: string, fim: string) => `${dataBr(inicio)} a ${dataBr(fim)}`;

/** Custo de 1 unidade: médio dos lotes com saldo, senão a referência. */
const custoMedio = (i: ItemControle) =>
  i.cadastro.quantidade > 0 ? i.cadastro.valor / i.cadastro.quantidade : i.custoReferencia;

const ordenar = (itens: ItemControle[]) =>
  [...itens].sort(
    (a, b) =>
      ORIGENS.findIndex((o) => o.valor === a.origem) - ORIGENS.findIndex((o) => o.valor === b.origem) ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  );

export function montarRelatorio(tipo: TipoRelatorio, ctx: Contexto): Relatorio {
  const hoje = ctx.hoje ?? hojeBr();
  const itens = ordenar(ctx.origem ? ctx.itens.filter((i) => i.origem === ctx.origem) : ctx.itens);
  const varios = !ctx.origem;
  const porItemId = new Map(itens.map((i) => [i.cadastro.itemId, i]));
  const movimentos = ctx.movimentos.filter((m) => porItemId.has(m.itemId));
  const doPeriodo = movimentos.filter((m) => m.data >= ctx.inicio && m.data <= ctx.fim);
  const nomePosicao = new Map(ctx.posicoes.map((p) => [p.id, p.nome]));
  const nomeResp = new Map(ctx.responsaveis.map((r) => [r.id, r.nome]));
  const responsaveis = (ids: string[]) => ids.map((id) => nomeResp.get(id) ?? "Removido").join(", ") || null;
  const colEstoque: Coluna[] = varios ? [{ titulo: "Estoque", tipo: "texto", largura: 22 }] : [];
  const celEstoque = (i: ItemControle): Celula[] => (varios ? [ROTULO_ORIGEM[i.origem]] : []);
  const estoque = nomeEstoque(ctx.origem);
  const periodo = textoPeriodo(ctx.inicio, ctx.fim);
  const base = (sufixo: string) => `${sufixo}-${ctx.origem ?? "todos"}-${hoje}`;

  switch (tipo) {
    case "estado": {
      const situacoes = itens.map(situacaoItem);
      const linhas: Linha[] = itens.map((i, n) => {
        const s = situacoes[n];
        const lugares = [
          ...new Set(
            i.cadastro.lotes
              .filter((l) => l.quantidade > 0)
              .map((l) => (l.posicaoId ? (nomePosicao.get(l.posicaoId) ?? "Posição removida") : "Sem posição")),
          ),
        ];
        return {
          celulas: [
            ...celEstoque(i),
            i.nome,
            i.categoria,
            i.cadastro.quantidade,
            unidadeCurta(i.unidade),
            i.cadastro.minimo,
            i.cadastro.pontoPedido,
            custoMedio(i),
            i.cadastro.valor,
            SITUACOES[s].rotulo,
            lugares.join(", ") || "–",
          ],
          tom: s === "critico" ? "perigo" : s === "atencao" ? "atencao" : undefined,
          destaque: [2 + (varios ? 1 : 0), 8 + (varios ? 1 : 0)],
        };
      });
      const valor = itens.reduce((t, i) => t + i.cadastro.valor, 0);
      return {
        tipo,
        titulo: "Estado atual do estoque",
        subtitulo: `${estoque} · posição de ${dataBr(hoje)}`,
        resumo: [
          { rotulo: "Itens", valor: itens.length, tipo: "qtd", tom: "primario" },
          { rotulo: "Valor em estoque", valor, tipo: "moeda", tom: "sucesso" },
          { rotulo: "Críticos", valor: situacoes.filter((s) => s === "critico").length, tipo: "qtd", tom: "perigo" },
          { rotulo: "Em atenção", valor: situacoes.filter((s) => s === "atencao").length, tipo: "qtd", tom: "atencao" },
        ],
        secoes: [
          {
            titulo: "Detalhamento dos itens",
            colunas: [
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 48 },
              { titulo: "Categoria", tipo: "texto", largura: 32 },
              { titulo: "Saldo", tipo: "qtd" },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Mínimo", tipo: "qtd" },
              { titulo: "P. pedido", tipo: "qtd" },
              { titulo: "Custo unit.", tipo: "custo" },
              { titulo: "Valor", tipo: "moeda" },
              { titulo: "Situação", tipo: "texto" },
              { titulo: "Posição", tipo: "texto", largura: 34 },
            ],
            linhas,
            total: [...(varios ? [""] : []), "Total", "", null, "", null, null, null, valor, "", ""],
            vazio: "Nenhum item no estoque.",
          },
        ],
        notas: ["Custo unitário = custo médio dos lotes com saldo (sem saldo, o último custo conhecido)."],
        arquivo: base("estoque-atual"),
      };
    }

    case "inventario": {
      type Soma = { q: number; v: number };
      const zero = (): Soma => ({ q: 0, v: 0 });
      const depois = new Map<string, Soma>();
      const entradas = new Map<string, Soma>();
      const saidas = new Map<string, Soma>();
      const somar = (m: Map<string, Soma>, id: string, q: number, v: number) => {
        const s = m.get(id) ?? zero();
        s.q += q;
        s.v += v;
        m.set(id, s);
      };
      for (const m of movimentos) {
        const sinal = ehEntrada(m.tipo) ? 1 : ehSaida(m.tipo) ? -1 : 0;
        if (!sinal) continue;
        const v = m.quantidade * m.custoUnitario;
        if (m.data > ctx.fim) somar(depois, m.itemId, sinal * m.quantidade, sinal * v);
        else if (m.data >= ctx.inicio) somar(sinal > 0 ? entradas : saidas, m.itemId, m.quantidade, v);
      }
      const arred = (n: number) => (Math.abs(n) < 1e-9 ? 0 : n);
      const tot = { ini: 0, ent: 0, sai: 0, fim: 0 };
      const linhas: Linha[] = [];
      const parados: ItemControle[] = [];
      for (const i of itens) {
        const id = i.cadastro.itemId;
        const d = depois.get(id) ?? zero();
        const e = entradas.get(id) ?? zero();
        const s = saidas.get(id) ?? zero();
        const fimQ = arred(i.cadastro.quantidade - d.q);
        const fimV = arred(i.cadastro.valor - d.v);
        const iniQ = arred(fimQ - e.q + s.q);
        const iniV = arred(fimV - e.v + s.v);
        if (!e.q && !s.q) parados.push(i);
        if (!e.q && !s.q && !iniQ && !fimQ) continue;
        tot.ini += iniV;
        tot.ent += e.v;
        tot.sai += s.v;
        tot.fim += fimV;
        linhas.push({
          celulas: [...celEstoque(i), i.nome, unidadeCurta(i.unidade), iniQ, iniV, e.q, e.v, s.q, s.v, fimQ, fimV, arred(fimQ - iniQ)],
        });
      }
      return {
        tipo,
        titulo: "Inventário do período",
        subtitulo: `${estoque} · ${periodo}`,
        resumo: [
          { rotulo: "Valor inicial", valor: tot.ini, tipo: "moeda" },
          { rotulo: "Entradas", valor: tot.ent, tipo: "moeda", tom: "sucesso" },
          { rotulo: "Saídas", valor: tot.sai, tipo: "moeda", tom: "perigo" },
          { rotulo: "Valor final", valor: tot.fim, tipo: "moeda", tom: "primario" },
          { rotulo: "Variação", valor: tot.fim - tot.ini, tipo: "moeda" },
        ],
        secoes: [
          {
            titulo: "Inventário por item",
            colunas: [
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 46 },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Saldo inicial", tipo: "qtd" },
              { titulo: "Valor inicial", tipo: "moeda" },
              { titulo: "Entradas", tipo: "qtd" },
              { titulo: "Valor entradas", tipo: "moeda" },
              { titulo: "Saídas", tipo: "qtd" },
              { titulo: "Valor saídas", tipo: "moeda" },
              { titulo: "Saldo final", tipo: "qtd" },
              { titulo: "Valor final", tipo: "moeda" },
              { titulo: "Variação", tipo: "qtd" },
            ],
            linhas,
            total: [...(varios ? [""] : []), "Total", "", null, tot.ini, null, tot.ent, null, tot.sai, null, tot.fim, null],
            vazio: "Nenhum item com saldo ou movimentação no período.",
          },
          {
            titulo: "Itens sem movimentação no período",
            colunas: [
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 60 },
              { titulo: "Categoria", tipo: "texto", largura: 40 },
              { titulo: "Saldo atual", tipo: "qtd" },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Valor atual", tipo: "moeda" },
            ],
            linhas: parados.map((i) => ({
              celulas: [...celEstoque(i), i.nome, i.categoria, i.cadastro.quantidade, unidadeCurta(i.unidade), i.cadastro.valor],
            })),
            vazio: "Todos os itens tiveram entrada ou saída no período.",
          },
        ],
        notas: [
          "Saldo inicial e final calculados a partir do saldo atual, desfazendo as movimentações registradas.",
          "Transferências entre posições não mudam o saldo total e ficam fora das entradas e saídas.",
        ],
        arquivo: base("inventario"),
      };
    }

    case "movimentacoes": {
      const linhas: Linha[] = [];
      const porItem = new Map<string, { ent: number; entV: number; sai: number; saiV: number }>();
      const porCategoria = new Map<string, { ent: number; sai: number; n: number }>();
      let ent = 0;
      let sai = 0;
      for (const m of doPeriodo) {
        const i = porItemId.get(m.itemId)!;
        const v = m.quantidade * m.custoUnitario;
        const entra = ehEntrada(m.tipo);
        const transf = m.tipo === "transferencia";
        const mov = transf
          ? `${m.origemId ? (nomePosicao.get(m.origemId) ?? "Posição removida") : "Sem posição"} → ${
              m.destinoId ? (nomePosicao.get(m.destinoId) ?? "Posição removida") : "Sem posição"
            }`
          : entra
            ? "Entrada"
            : "Saída";
        linhas.push({
          celulas: [
            dataBr(m.data),
            ...celEstoque(i),
            i.nome,
            ROTULO_MOVIMENTO[m.tipo],
            mov,
            m.quantidade,
            unidadeCurta(i.unidade),
            transf ? null : v,
            m.lote,
            responsaveis(m.responsaveis),
            m.observacao,
          ],
          tom: transf ? undefined : entra ? "sucesso" : "perigo",
          destaque: [3 + (varios ? 1 : 0)],
        });
        if (transf) continue;
        const t = porItem.get(i.chave) ?? { ent: 0, entV: 0, sai: 0, saiV: 0 };
        const c = porCategoria.get(i.categoria) ?? { ent: 0, sai: 0, n: 0 };
        c.n++;
        if (entra) {
          t.ent += m.quantidade;
          t.entV += v;
          c.ent += v;
          ent += v;
        } else {
          t.sai += m.quantidade;
          t.saiV += v;
          c.sai += v;
          sai += v;
        }
        porItem.set(i.chave, t);
        porCategoria.set(i.categoria, c);
      }
      return {
        tipo,
        titulo: "Movimentações do estoque",
        subtitulo: `${estoque} · ${periodo}`,
        resumo: [
          { rotulo: "Movimentações", valor: doPeriodo.length, tipo: "qtd", tom: "primario" },
          { rotulo: "Entradas", valor: ent, tipo: "moeda", tom: "sucesso" },
          { rotulo: "Saídas", valor: sai, tipo: "moeda", tom: "perigo" },
          { rotulo: "Saldo", valor: ent - sai, tipo: "moeda" },
        ],
        secoes: [
          {
            titulo: "Movimentações",
            colunas: [
              { titulo: "Data", tipo: "texto" },
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 40 },
              { titulo: "Tipo", tipo: "texto" },
              { titulo: "Movimento", tipo: "texto", largura: 30 },
              { titulo: "Qtd.", tipo: "qtd" },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Valor", tipo: "moeda" },
              { titulo: "Lote", tipo: "texto" },
              { titulo: "Responsáveis", tipo: "texto", largura: 28 },
              { titulo: "Observação", tipo: "texto", largura: 36 },
            ],
            linhas,
            vazio: "Nenhuma movimentação no período.",
          },
          {
            titulo: "Totais por item",
            colunas: [
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 60 },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Entradas", tipo: "qtd" },
              { titulo: "Valor entradas", tipo: "moeda" },
              { titulo: "Saídas", tipo: "qtd" },
              { titulo: "Valor saídas", tipo: "moeda" },
              { titulo: "Saldo", tipo: "qtd" },
            ],
            linhas: itens
              .filter((i) => porItem.has(i.chave))
              .map((i) => {
                const t = porItem.get(i.chave)!;
                return {
                  celulas: [...celEstoque(i), i.nome, unidadeCurta(i.unidade), t.ent, t.entV, t.sai, t.saiV, t.ent - t.sai],
                };
              }),
            total: [...(varios ? [""] : []), "Total", "", null, ent, null, sai, null],
            vazio: "Nenhuma entrada ou saída no período.",
          },
          {
            titulo: "Totais por categoria",
            colunas: [
              { titulo: "Categoria", tipo: "texto", largura: 70 },
              { titulo: "Movimentações", tipo: "qtd" },
              { titulo: "Entradas", tipo: "moeda" },
              { titulo: "Saídas", tipo: "moeda" },
              { titulo: "Saldo", tipo: "moeda" },
            ],
            linhas: [...porCategoria.entries()]
              .sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
              .map(([nome, c]) => ({ celulas: [nome, c.n, c.ent, c.sai, c.ent - c.sai] })),
            total: ["Total", null, ent, sai, ent - sai],
            vazio: "Nenhuma entrada ou saída no período.",
          },
        ],
        notas: ["Valores a custo (quantidade × custo unitário do lote). Transferências não têm valor: só mudam o lugar."],
        arquivo: base("movimentacoes"),
      };
    }

    case "ajustes": {
      const ajustes = doPeriodo.filter((m) => m.tipo === "ajuste_entrada" || m.tipo === "ajuste_saida");
      let mais = 0;
      let menos = 0;
      const linhas: Linha[] = ajustes.map((m) => {
        const i = porItemId.get(m.itemId)!;
        const v = m.quantidade * m.custoUnitario;
        const paraMais = m.tipo === "ajuste_entrada";
        if (paraMais) mais += v;
        else menos += v;
        return {
          celulas: [
            dataBr(m.data),
            ...celEstoque(i),
            i.nome,
            paraMais ? "Para mais" : "Para menos",
            (paraMais ? 1 : -1) * m.quantidade,
            unidadeCurta(i.unidade),
            (paraMais ? 1 : -1) * v,
            m.observacao,
            responsaveis(m.responsaveis),
          ],
          tom: paraMais ? "sucesso" : "perigo",
          destaque: [2 + (varios ? 1 : 0)],
        };
      });
      return {
        tipo,
        titulo: "Ajustes de estoque",
        subtitulo: `${estoque} · ${periodo}`,
        resumo: [
          { rotulo: "Ajustes", valor: ajustes.length, tipo: "qtd", tom: "primario" },
          { rotulo: "Para mais", valor: mais, tipo: "moeda", tom: "sucesso" },
          { rotulo: "Para menos", valor: menos, tipo: "moeda", tom: "perigo" },
          { rotulo: "Saldo a custo", valor: mais - menos, tipo: "moeda" },
        ],
        secoes: [
          {
            titulo: "Ajustes do período",
            colunas: [
              { titulo: "Data", tipo: "texto" },
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 48 },
              { titulo: "Ajuste", tipo: "texto" },
              { titulo: "Qtd.", tipo: "qtd" },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Valor", tipo: "moeda" },
              { titulo: "Motivo", tipo: "texto", largura: 60 },
              { titulo: "Responsáveis", tipo: "texto", largura: 34 },
            ],
            linhas,
            total: ["", ...(varios ? [""] : []), "Saldo", "", null, "", mais - menos, "", ""],
            vazio: "Nenhum ajuste no período.",
          },
        ],
        notas: ["Ajustes corrigem diferenças de contagem. Valor a custo do lote; negativo = para menos."],
        arquivo: base("ajustes"),
      };
    }

    case "compras": {
      const lista = itens
        .map((i) => ({ i, s: situacaoItem(i) }))
        .filter((x) => x.s === "critico" || x.s === "atencao")
        .sort((a, b) => (a.s === "critico" ? 0 : 1) - (b.s === "critico" ? 0 : 1) || a.i.nome.localeCompare(b.i.nome, "pt-BR"));
      let total = 0;
      let semMeta = 0;
      const linhas: Linha[] = lista.map(({ i, s }) => {
        const meta = i.cadastro.pontoPedido ?? i.cadastro.minimo;
        const comprar = meta != null ? Math.max(0, meta - i.cadastro.quantidade) : null;
        const custo = custoMedio(i);
        const estimado = comprar != null && custo > 0 ? comprar * custo : null;
        if (estimado != null) total += estimado;
        if (comprar == null) semMeta++;
        return {
          celulas: [
            SITUACOES[s].rotulo,
            ...celEstoque(i),
            i.nome,
            i.categoria,
            i.cadastro.quantidade,
            meta,
            comprar,
            unidadeCurta(i.unidade),
            custo > 0 ? custo : null,
            estimado,
          ],
          tom: s === "critico" ? "perigo" : "atencao",
          destaque: [0],
        };
      });
      return {
        tipo,
        titulo: "Lista de compras",
        subtitulo: `${estoque} · itens para repor em ${dataBr(hoje)}`,
        resumo: [
          { rotulo: "Itens para repor", valor: lista.length, tipo: "qtd", tom: "primario" },
          { rotulo: "Críticos", valor: lista.filter((x) => x.s === "critico").length, tipo: "qtd", tom: "perigo" },
          { rotulo: "Custo estimado", valor: total, tipo: "moeda", tom: "sucesso" },
        ],
        secoes: [
          {
            titulo: "Itens para repor",
            colunas: [
              { titulo: "Prioridade", tipo: "texto" },
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 48 },
              { titulo: "Categoria", tipo: "texto", largura: 32 },
              { titulo: "Saldo", tipo: "qtd" },
              { titulo: "P. pedido", tipo: "qtd" },
              { titulo: "Comprar", tipo: "qtd" },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Custo unit.", tipo: "custo" },
              { titulo: "Custo estimado", tipo: "moeda" },
            ],
            linhas,
            total: ["", ...(varios ? [""] : []), "Total estimado", "", null, null, null, "", null, total],
            vazio: "Nenhum item abaixo do ponto de pedido. Nada para comprar agora.",
          },
        ],
        notas: [
          "Comprar = quanto falta para voltar ao ponto de pedido (ou ao mínimo, quando não há ponto de pedido).",
          "Custo estimado pelo custo médio do estoque ou pelo último custo conhecido: confira os preços na hora da compra.",
          ...(semMeta
            ? [`${semMeta === 1 ? "1 item está" : `${semMeta} itens estão`} sem mínimo nem ponto de pedido: defina em Configurar para calcular a quantidade.`]
            : []),
          "Ao receber, registre a compra em Repor no estoque: o custo entra no lote e no custo médio.",
        ],
        arquivo: base("lista-de-compras"),
      };
    }

    case "indicadores": {
      const c = calcularControle(itens, ctx.diasTela, hoje);
      const insumo = ctx.origem === "insumo";
      const p = ctx.rotuloPeriodoTela;
      return {
        tipo,
        titulo: "Indicadores e Curva ABC",
        subtitulo: `${estoque} · últimos ${p}`,
        resumo: [
          { rotulo: "Valor em estoque", valor: c.valor, tipo: "moeda", tom: "sucesso" },
          { rotulo: insumo ? "Consumo (CMV)" : "Custo das saídas", valor: insumo ? c.cmv : c.consumo, tipo: "moeda", tom: "primario" },
          { rotulo: "Perdas", valor: c.perdas, tipo: "moeda", tom: "perigo" },
          { rotulo: "Saúde", valor: c.saude.fracao, tipo: "pct", tom: "atencao" },
        ],
        secoes: [
          {
            titulo: "Indicadores",
            colunas: [
              { titulo: "Indicador", tipo: "texto", largura: 90 },
              { titulo: "Valor", tipo: "texto", largura: 50 },
            ],
            linhas: (
              [
                ["Itens cadastrados", String(c.itens.length)],
                ["Itens com saldo", String(c.comSaldo)],
                ["Categorias", String(c.categorias)],
                ["Valor em estoque", moeda(c.valor)],
                ...(insumo
                  ? [
                      [`Consumo dos ingredientes (CMV) · ${p}`, moeda(c.cmv)],
                      [`Embalagens (Não-CMV) · ${p}`, moeda(c.naoCmv)],
                    ]
                  : [[`Custo das saídas · ${p}`, moeda(c.consumo)]]),
                [`Perdas e vencimentos · ${p}`, moeda(c.perdas)],
                ["Giro anual", c.giro == null ? "–" : `${c.giro.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vezes`],
                ["Cobertura", c.coberturaDias == null ? "–" : `${Math.round(c.coberturaDias)} dias`],
                [
                  "Saúde (acima do ponto de pedido)",
                  c.saude.fracao == null ? "Sem limites definidos" : `${c.saude.adequados} de ${c.saude.comLimites} itens`,
                ],
                ["Itens para repor", String(c.paraRepor.length)],
                ["Lotes vencidos / vencendo em 7 dias", `${c.vencidos.length} / ${c.vencendo.length}`],
              ] as [string, string][]
            ).map((l) => ({ celulas: l })),
            vazio: "",
          },
          {
            titulo: "Curva ABC do consumo",
            colunas: [
              { titulo: "#", tipo: "qtd" },
              ...colEstoque,
              { titulo: "Item", tipo: "texto", largura: 60 },
              { titulo: "Saídas", tipo: "qtd" },
              { titulo: "Unid.", tipo: "texto" },
              { titulo: "Valor", tipo: "moeda" },
              { titulo: "% do total", tipo: "pct" },
              { titulo: "Acumulado", tipo: "pct" },
              { titulo: "Classe", tipo: "texto" },
            ],
            linhas: c.abc.map((l, n) => ({
              celulas: [n + 1, ...celEstoque(l.item), l.item.nome, l.quantidade, unidadeCurta(l.item.unidade), l.valor, l.parte, l.acumulado, l.classe],
              tom: l.classe === "A" ? "primario" : undefined,
              destaque: [7 + (varios ? 1 : 0)],
            })),
            vazio: "Nenhuma saída com custo no período.",
          },
          {
            titulo: "Classes",
            colunas: [
              { titulo: "Classe", tipo: "texto", largura: 30 },
              { titulo: "Itens", tipo: "qtd" },
              { titulo: "Valor", tipo: "moeda" },
              { titulo: "% do consumo", tipo: "pct" },
              { titulo: "Controle", tipo: "texto", largura: 80 },
            ],
            linhas: CLASSES_ABC.map((x) => ({
              celulas: [x.rotulo, c.resumoAbc[x.classe].itens, c.resumoAbc[x.classe].valor, c.resumoAbc[x.classe].parte, x.dica],
            })),
            vazio: "",
          },
        ],
        notas: [
          "Consumo = saídas por uso ou venda, perdas, vencimentos e o usado na produção (ajustes e transferências não contam).",
          "Curva ABC: A até 80% do valor consumido, B até 95%, C o restante.",
        ],
        arquivo: base("indicadores"),
      };
    }
  }
}

const moeda = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Texto de uma célula (PDF e tela). */
export function formatarCelula(v: Celula, tipo: TipoColuna): string {
  if (v == null || v === "") return v === "" ? "" : "–";
  if (typeof v === "string") return v;
  switch (tipo) {
    case "moeda":
      return moeda(v);
    case "custo":
      return v > 0 && v < 0.1
        ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 4, maximumFractionDigits: 4 })
        : moeda(v);
    case "pct":
      return `${(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    case "qtd":
      return v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
    default:
      return String(v);
  }
}
