import { ehEntrada } from "../gastos-recebimentos/tipos";
import type { GrupoFinanceiro } from "../contas/catalogo-categorias";
import type { LancamentoAnalise } from "../_comum/tipos";

/** Contas puras dos Gráficos e relatórios (mesmo código no servidor e no navegador). */

type L = LancamentoAnalise;
const r2 = (v: number) => Math.round(v * 100) / 100;
const DIA = 86_400_000;

export const somarDias = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DIA).toISOString().slice(0, 10);
export const diasEntre = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DIA) + 1;

export function totais(lancs: L[]) {
  let entradas = 0;
  let saidas = 0;
  for (const l of lancs) {
    if (ehEntrada(l.grupo)) entradas += l.valor;
    else saidas += l.valor;
  }
  const resultado = entradas - saidas;
  return {
    entradas: r2(entradas),
    saidas: r2(saidas),
    resultado: r2(resultado),
    /** Resultado ÷ entradas (null sem entradas). */
    margem: entradas > 0 ? resultado / entradas : null,
  };
}

// ------------------------------------------------------------------ Séries no tempo

export type Ponto = { chave: string; rotulo: string; titulo: string; entradas: number; saidas: number };
export type Agrupamento = "dia" | "semana" | "mes";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const diaMes = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Até 31 dias: por dia; até 120: por semana (começando no domingo); acima: por mês. */
export const agrupamentoPara = (inicio: string, fim: string): Agrupamento => {
  const dias = diasEntre(inicio, fim);
  return dias <= 31 ? "dia" : dias <= 120 ? "semana" : "mes";
};

const inicioDaSemana = (d: string) => somarDias(d, -new Date(`${d}T00:00:00Z`).getUTCDay());

export function serie(lancs: L[], inicio: string, fim: string, por: Agrupamento): Ponto[] {
  const pontos = new Map<string, Ponto>();
  const chaveDe = (d: string) => (por === "dia" ? d : por === "semana" ? inicioDaSemana(d) : d.slice(0, 7));
  // Todos os intervalos do período, inclusive os vazios.
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) {
    const k = chaveDe(d);
    if (pontos.has(k)) continue;
    const rotulo = por === "mes" ? `${MESES[+k.slice(5, 7) - 1]}/${k.slice(2, 4)}` : diaMes(k);
    const titulo =
      por === "dia" ? diaMes(k) : por === "semana" ? `Semana de ${diaMes(k)}` : rotulo;
    pontos.set(k, { chave: k, rotulo, titulo, entradas: 0, saidas: 0 });
  }
  for (const l of lancs) {
    const p = pontos.get(chaveDe(l.data));
    if (!p) continue;
    if (ehEntrada(l.grupo)) p.entradas = r2(p.entradas + l.valor);
    else p.saidas = r2(p.saidas + l.valor);
  }
  return [...pontos.values()];
}

/** Média por dia da semana (domingo = 0): total ÷ quantas vezes o dia aparece no período. */
export function porDiaDaSemana(lancs: L[], inicio: string, fim: string) {
  const NOMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const ocorrencias = Array(7).fill(0);
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) ocorrencias[new Date(`${d}T00:00:00Z`).getUTCDay()]++;
  const soma = NOMES.map(() => ({ entradas: 0, saidas: 0 }));
  for (const l of lancs) {
    const s = soma[new Date(`${l.data}T00:00:00Z`).getUTCDay()];
    if (ehEntrada(l.grupo)) s.entradas += l.valor;
    else s.saidas += l.valor;
  }
  return NOMES.map((nome, i) => ({
    nome,
    entradas: ocorrencias[i] ? r2(soma[i].entradas / ocorrencias[i]) : 0,
    saidas: ocorrencias[i] ? r2(soma[i].saidas / ocorrencias[i]) : 0,
  }));
}

// ------------------------------------------------------------------ Categorias

/** Ordem fixa dos grupos de saída (cores `--serie-1..5`, validadas para daltonismo). */
export const GRUPOS_SAIDA: Exclude<GrupoFinanceiro, "recebimentos">[] = [
  "operacionais",
  "variaveis",
  "pessoas",
  "impostos",
  "aquisicoes",
];

export function porGrupo(lancs: L[]) {
  const total = new Map<GrupoFinanceiro, number>();
  for (const l of lancs) if (!ehEntrada(l.grupo)) total.set(l.grupo, (total.get(l.grupo) ?? 0) + l.valor);
  return GRUPOS_SAIDA.map((g, i) => ({ grupo: g, cor: `var(--serie-${i + 1})`, total: r2(total.get(g) ?? 0) }));
}

export type ItemCategoria = { nome: string; principal: string; grupo: GrupoFinanceiro; total: number; anterior: number };

/** Totais por subcategoria (entradas ou saídas), com o período anterior para comparar. */
export function porSubcategoria(lancs: L[], anteriores: L[], entradas: boolean): ItemCategoria[] {
  const mapa = new Map<string, ItemCategoria>();
  const somar = (ls: L[], campo: "total" | "anterior") => {
    for (const l of ls) {
      if (ehEntrada(l.grupo) !== entradas) continue;
      const k = `${l.principal}|${l.subcategoria}`;
      const item = mapa.get(k) ?? { nome: l.subcategoria, principal: l.principal, grupo: l.grupo, total: 0, anterior: 0 };
      item[campo] = r2(item[campo] + l.valor);
      mapa.set(k, item);
    }
  };
  somar(lancs, "total");
  somar(anteriores, "anterior");
  return [...mapa.values()].sort((a, b) => b.total - a.total || b.anterior - a.anterior);
}

export function porForma(lancs: L[], rotulos: Record<string, string>) {
  const mapa = new Map<string, number>();
  for (const l of lancs) {
    const k = l.formaPagamento ? (rotulos[l.formaPagamento] ?? l.formaPagamento) : "Não informada";
    mapa.set(k, (mapa.get(k) ?? 0) + l.valor);
  }
  return [...mapa].map(([nome, total]) => ({ nome, total: r2(total) })).sort((a, b) => b.total - a.total);
}

// ------------------------------------------------------------------ Saldo

export type PontoSaldo = { data: string; rotulo: string; realizado: number | null; projetado: number | null };

/**
 * Saldo dia a dia: realizado (só os pagos) até hoje e projetado (somando os pendentes)
 * de hoje em diante. Pendentes vencidos entram na projeção no dia de hoje.
 */
export function saldoDiario(
  todos: L[],
  saldoInicio: number,
  /** Contas abertas no meio do período: o saldo inicial entra no dia da abertura. */
  aberturas: { data: string; valor: number }[],
  inicio: string,
  fim: string,
  hoje: string,
): PontoSaldo[] {
  const pagosNoDia = new Map<string, number>();
  const pendentesNoDia = new Map<string, number>();
  for (const a of aberturas) pagosNoDia.set(a.data, (pagosNoDia.get(a.data) ?? 0) + a.valor);
  for (const l of todos) {
    const v = ehEntrada(l.grupo) ? l.valor : -l.valor;
    const mapa = l.pago ? pagosNoDia : pendentesNoDia;
    const dia = !l.pago && l.data < hoje ? hoje : l.data;
    mapa.set(dia, (mapa.get(dia) ?? 0) + v);
  }
  const pontos: PontoSaldo[] = [];
  // A linha projetada sai do realizado da véspera, para as duas se encontrarem no gráfico.
  const vespera = somarDias(hoje, -1);
  let realizado = saldoInicio;
  let pendente = 0;
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) {
    realizado += pagosNoDia.get(d) ?? 0;
    if (d >= hoje) pendente += pendentesNoDia.get(d) ?? 0;
    pontos.push({
      data: d,
      rotulo: diaMes(d),
      realizado: d <= hoje ? r2(realizado) : null,
      projetado: d >= hoje ? r2(realizado + pendente) : d === vespera ? r2(realizado) : null,
    });
  }
  return pontos;
}

// ------------------------------------------------------------------ Ritmo

/** Dias já vividos do período (até hoje), para as médias por dia. */
export const diasDecorridos = (inicio: string, fim: string, hoje: string) =>
  hoje < inicio ? 0 : diasEntre(inicio, fim < hoje ? fim : hoje);

export function ritmo(lancs: L[], anteriores: L[], inicio: string, fim: string, anterior: { inicio: string; fim: string }, hoje: string) {
  const dias = Math.max(diasDecorridos(inicio, fim, hoje), 1);
  const diasAnt = Math.max(diasEntre(anterior.inicio, anterior.fim), 1);
  const t = totais(lancs.filter((l) => l.data <= hoje));
  const a = totais(anteriores);
  const ativos = new Set(lancs.map((l) => l.data)).size;
  const variacao = (atual: number, antes: number) => (antes > 0 ? (atual - antes) / antes : null);
  const entradaDia = t.entradas / dias;
  const saidaDia = t.saidas / dias;
  return {
    dias,
    entradaDia: r2(entradaDia),
    saidaDia: r2(saidaDia),
    variacaoEntrada: variacao(entradaDia, a.entradas / diasAnt),
    variacaoSaida: variacao(saidaDia, a.saidas / diasAnt),
    /** Lançamentos por dia em que houve movimento. */
    velocidade: ativos ? lancs.length / ativos : 0,
    diasAtivos: ativos,
    /** Queima líquida por dia (saídas − entradas); ≤ 0 = as entradas cobrem as saídas. */
    queimaLiquida: r2(saidaDia - entradaDia),
  };
}

/** Quantos dias o saldo dura na queima líquida atual (null = sem queima). */
export function pistaDeCaixa(saldo: number, queimaLiquida: number, hoje: string) {
  if (queimaLiquida <= 0) return { dias: null, esgota: null };
  const dias = saldo <= 0 ? 0 : Math.floor(saldo / queimaLiquida);
  return { dias, esgota: somarDias(hoje, dias) };
}

// ------------------------------------------------------------------ Alertas

export type Alerta = { tom: "perigo" | "atencao" | "info"; titulo: string; texto: string };

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pctTxt = (f: number) => `${Math.round(f * 100)}%`;

export function alertas({
  todos,
  doRegime,
  anteriores,
  saldoProjetado,
  hoje,
  cmvPct,
}: {
  todos: L[];
  doRegime: L[];
  anteriores: L[];
  saldoProjetado: PontoSaldo[];
  hoje: string;
  cmvPct: number | null;
}): Alerta[] {
  const lista: Alerta[] = [];
  const vencidos = todos.filter((l) => !l.pago && l.data < hoje && !ehEntrada(l.grupo));
  if (vencidos.length)
    lista.push({
      tom: "perigo",
      titulo: `${vencidos.length} ${vencidos.length === 1 ? "conta vencida" : "contas vencidas"}`,
      texto: `${moeda(vencidos.reduce((s, l) => s + l.valor, 0))} em gastos com a data já passada e ainda não pagos.`,
    });
  const atrasados = todos.filter((l) => !l.pago && l.data < hoje && ehEntrada(l.grupo));
  if (atrasados.length)
    lista.push({
      tom: "atencao",
      titulo: `${atrasados.length} ${atrasados.length === 1 ? "recebimento atrasado" : "recebimentos atrasados"}`,
      texto: `${moeda(atrasados.reduce((s, l) => s + l.valor, 0))} que já deviam ter entrado.`,
    });
  const semana = somarDias(hoje, 7);
  const aVencer = todos.filter((l) => !l.pago && !ehEntrada(l.grupo) && l.data >= hoje && l.data <= semana);
  if (aVencer.length)
    lista.push({
      tom: "info",
      titulo: `${aVencer.length} ${aVencer.length === 1 ? "conta vence" : "contas vencem"} nos próximos 7 dias`,
      texto: `${moeda(aVencer.reduce((s, l) => s + l.valor, 0))} a pagar até ${semana.split("-").reverse().join("/")}.`,
    });
  const negativo = saldoProjetado.find((p) => (p.projetado ?? p.realizado ?? 0) < 0);
  if (negativo)
    lista.push({
      tom: "perigo",
      titulo: "Saldo fica negativo",
      texto: `Com o que está lançado, o saldo fica abaixo de zero em ${negativo.rotulo}.`,
    });
  const t = totais(doRegime);
  if (t.saidas > t.entradas && t.saidas > 0)
    lista.push({
      tom: "perigo",
      titulo: "Gastou mais do que entrou",
      texto: `As saídas passaram as entradas em ${moeda(t.saidas - t.entradas)} no período.`,
    });
  if (cmvPct !== null && cmvPct > 0.4)
    lista.push({
      tom: "atencao",
      titulo: `CMV alto (${pctTxt(cmvPct)})`,
      texto: "O custo das mercadorias passou de 40% das vendas. Vale rever os preços e as compras.",
    });
  // Categorias de gasto que cresceram muito em relação ao período anterior.
  for (const c of porSubcategoria(doRegime, anteriores, false).slice(0, 15)) {
    if (c.anterior >= 100 && c.total > c.anterior * 1.3)
      lista.push({
        tom: "atencao",
        titulo: `${c.nome} subiu ${pctTxt(c.total / c.anterior - 1)}`,
        texto: `${moeda(c.total)} no período, contra ${moeda(c.anterior)} no anterior.`,
      });
  }
  const gastos = porSubcategoria(doRegime, [], false);
  const totalGastos = gastos.reduce((s, c) => s + c.total, 0);
  if (gastos[0] && totalGastos > 0 && gastos[0].total / totalGastos > 0.4 && gastos.length > 1)
    lista.push({
      tom: "info",
      titulo: `${gastos[0].nome} concentra ${pctTxt(gastos[0].total / totalGastos)} dos gastos`,
      texto: "Uma categoria só responde por boa parte das saídas.",
    });
  return lista;
}
