import type { Relatorio, Secao } from "../../modulo-estoque/controle-estoque/relatorios";
import { dataBr } from "../_comum/periodo";
import { GRUPOS } from "../contas/catalogo-categorias";
import { montarDre } from "../dre/calculo";
import { FORMAS, ehEntrada } from "../gastos-recebimentos/tipos";
import { porGrupo, porSubcategoria, totais } from "./calculo";
import type { Contexto } from "./tela-relatorios";

/** Monta o relatório do período no formato que os desenhos de PDF e Excel do estoque usam. */
export function relatorioFinanceiro(ctx: Contexto, contaNome: string | null): Relatorio {
  const { periodo, hoje, regime } = ctx.filtros;
  const t = totais(ctx.lancs);
  const d = montarDre(ctx.lancs);
  const vazio = "Nada no período.";

  const categorias = (entradas: boolean, titulo: string): Secao => {
    const itens = porSubcategoria(ctx.lancs, ctx.anteriores, entradas);
    const total = itens.reduce((s, i) => s + i.total, 0);
    return {
      titulo,
      colunas: [
        { titulo: "Subcategoria", tipo: "texto", largura: 60 },
        { titulo: "Categoria", tipo: "texto", largura: 50 },
        { titulo: "Período", tipo: "moeda" },
        { titulo: "Anterior", tipo: "moeda" },
        { titulo: "Variação", tipo: "pct" },
        { titulo: "% do total", tipo: "pct" },
      ],
      linhas: itens.map((i) => ({
        celulas: [i.nome, i.principal, i.total, i.anterior, i.anterior ? i.total / i.anterior - 1 : null, total ? i.total / total : null],
      })),
      total: ["Total", "", total, itens.reduce((s, i) => s + i.anterior, 0), null, total ? 1 : null],
      vazio,
    };
  };

  const grupos = porGrupo(ctx.lancs).filter((g) => g.total > 0);
  const somaGrupos = grupos.reduce((s, g) => s + g.total, 0);

  const secoes: Secao[] = [
    {
      titulo: "Gastos por grupo",
      colunas: [
        { titulo: "Grupo", tipo: "texto", largura: 70 },
        { titulo: "Total", tipo: "moeda" },
        { titulo: "% dos gastos", tipo: "pct" },
      ],
      linhas: grupos.map((g) => ({ celulas: [GRUPOS[g.grupo].rotulo, g.total, somaGrupos ? g.total / somaGrupos : null] })),
      total: ["Total", somaGrupos, somaGrupos ? 1 : null],
      vazio,
    },
    categorias(true, "Recebimentos por categoria"),
    categorias(false, "Gastos por categoria"),
    {
      titulo: "Indicadores",
      colunas: [
        { titulo: "Indicador", tipo: "texto", largura: 80 },
        { titulo: "Valor", tipo: "moeda" },
        { titulo: "% das vendas", tipo: "pct" },
      ],
      linhas: [
        ["Receita bruta (vendas)", d.receitaBruta, d.receitaBruta ? 1 : null],
        ["CMV", d.cmv, d.pct.cmv],
        ["Margem de contribuição", d.margemContribuicao, d.pct.margemContribuicao],
        ["Gastos fixos", d.despesasFixas, d.pct.despesasFixas],
        ["Resultado operacional", d.resultadoOperacional, d.pct.margemOperacional],
        ["Resultado líquido", d.resultadoLiquido, d.pct.margemLiquida],
        ["Ponto de equilíbrio", d.pontoEquilibrio, null],
      ].map(([r, v, p]) => ({
        celulas: [r, v, p],
        tom: typeof v === "number" && v < 0 ? ("perigo" as const) : undefined,
      })),
      vazio,
    },
    {
      titulo: "Lançamentos",
      colunas: [
        { titulo: "Data", tipo: "texto", largura: 22 },
        { titulo: "Tipo", tipo: "texto", largura: 32 },
        { titulo: "Categoria", tipo: "texto", largura: 48 },
        { titulo: "Descrição", tipo: "texto", largura: 55 },
        { titulo: "Pessoa", tipo: "texto", largura: 38 },
        { titulo: "Forma", tipo: "texto", largura: 28 },
        { titulo: "Situação", tipo: "texto", largura: 22 },
        { titulo: "Valor", tipo: "moeda" },
      ],
      linhas: [...ctx.lancs]
        .sort((a, b) => a.data.localeCompare(b.data))
        .map((l) => {
          const vencido = !l.pago && l.data < hoje;
          return {
            celulas: [
              dataBr(l.data),
              GRUPOS[l.grupo].rotulo,
              `${l.principal} › ${l.subcategoria}`,
              l.descricao ?? "",
              l.pessoa ?? "",
              l.formaPagamento ? FORMAS[l.formaPagamento] : "",
              l.pago ? "Pago" : vencido ? "Vencido" : "A pagar",
              ehEntrada(l.grupo) ? l.valor : -l.valor,
            ],
            tom: vencido ? ("perigo" as const) : undefined,
          };
        }),
      total: ["Resultado", "", "", "", "", "", "", t.resultado],
      vazio,
    },
  ];

  return {
    tipo: "financeiro",
    titulo: "Relatório financeiro",
    subtitulo: `${dataBr(periodo.inicio)} a ${dataBr(periodo.fim)} · ${contaNome ?? "Todas as contas"} · ${
      regime === "caixa" ? "só pagos" : "pagos e a pagar"
    }`,
    resumo: [
      { rotulo: "Receitas", valor: t.entradas, tipo: "moeda", tom: "sucesso" },
      { rotulo: "Despesas", valor: t.saidas, tipo: "moeda", tom: "atencao" },
      { rotulo: "Resultado", valor: t.resultado, tipo: "moeda", tom: t.resultado < 0 ? "perigo" : "primario" },
      { rotulo: "Margem", valor: t.margem, tipo: "pct" },
      { rotulo: "Saldo atual", valor: ctx.saldo.atual, tipo: "moeda" },
    ],
    secoes,
    notas: [
      "Receitas = recebimentos; despesas = os outros grupos (operacionais, variáveis, pessoas, impostos e aquisições).",
      "Indicadores sobre a receita bruta (categoria Vendas), como na DRE.",
      regime === "caixa"
        ? "Só o que já foi pago ou recebido."
        : "Inclui o que está a pagar e a receber no período.",
    ],
    arquivo: `relatorio-financeiro-${periodo.inicio}-${periodo.fim}`,
  };
}
