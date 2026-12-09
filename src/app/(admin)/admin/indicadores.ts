import type { Cliente, PagamentoAdmin } from "./tipos";

/** "2026-12-09" no horário de Brasília. */
const diaBR = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

// ------------------------------------------------------------------ Indicadores

const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const variacao = (atual: number, anterior: number) =>
  anterior === 0 ? (atual > 0 ? null : 0) : (atual - anterior) / anterior;

/** Números da Visão geral, calculados a partir das listas. */
export function indicadores(clientes: Cliente[], pags: PagamentoAdmin[]) {
  const agora = new Date();
  const hoje = diaBR(agora);
  const diasCadastro = clientes.map((c) => diaBR(new Date(c.cadastroEm)));

  const contarEntre = (inicio: string, fim: string) =>
    diasCadastro.filter((d) => d >= inicio && d <= fim).length;

  const semana = contarEntre(somarDias(hoje, -6), hoje);
  const semanaAnterior = contarEntre(somarDias(hoje, -13), somarDias(hoje, -7));

  const mes = hoje.slice(0, 7);
  const mesAnterior = somarDias(`${mes}-01`, -1).slice(0, 7);
  const receitaDe = (m: string) =>
    pags.filter((p) => p.pagoEm.startsWith(m)).reduce((s, p) => s + p.valor, 0);

  const conta = (s: Cliente["situacao"]) =>
    clientes.filter((c) => c.situacao === s).length;

  // Cadastros por dia (30 dias) e por semana (12 semanas, terminando hoje).
  const porDia = Array.from({ length: 30 }, (_, i) => {
    const dia = somarDias(hoje, i - 29);
    return { chave: dia, cadastros: contarEntre(dia, dia) };
  });
  const porSemana = Array.from({ length: 12 }, (_, i) => {
    const fim = somarDias(hoje, -7 * (11 - i));
    const inicio = somarDias(fim, -6);
    return { chave: inicio, fim, cadastros: contarEntre(inicio, fim) };
  });

  // Evolução mensal (12 meses): total de clientes e assinantes no fim de cada mês.
  const meses = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(`${mes}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (11 - i));
    return d.toISOString().slice(0, 7);
  });
  const evolucao = meses.map((m) => {
    const ultimo = somarDias(
      `${new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1)).toISOString().slice(0, 7)}-01`,
      -1,
    );
    const corte = m === mes ? hoje : ultimo;
    const fimDoDia = new Date(`${corte}T23:59:59-03:00`);
    const assinantes = new Set(
      pags
        .filter((p) => p.pagoEm <= corte && new Date(p.acessoAte) >= fimDoDia)
        .map((p) => p.negocioId),
    ).size;
    return {
      mes: m,
      clientes: diasCadastro.filter((d) => d <= corte).length,
      assinantes,
    };
  });

  // Conversão: dos clientes cujo teste já acabou (ou que pagaram), quantos pagaram.
  const pagaram = new Set(pags.map((p) => p.negocioId));
  const decididos = clientes.filter(
    (c) =>
      !c.isento &&
      c.negocioId &&
      (pagaram.has(c.negocioId) || !c.testeAte || new Date(c.testeAte) <= agora),
  );
  const convertidos = decididos.filter((c) => pagaram.has(c.negocioId!)).length;

  // Testes que acabam em até 3 dias (para chamar o cliente).
  const testesAcabando = clientes
    .filter(
      (c) =>
        c.situacao === "teste" &&
        c.ate &&
        new Date(c.ate).getTime() - agora.getTime() <= 3 * 86_400_000,
    )
    .sort((a, b) => a.ate!.localeCompare(b.ate!));

  return {
    total: clientes.length,
    testesAcabando,
    hoje: contarEntre(hoje, hoje),
    semana,
    variacaoSemana: variacao(semana, semanaAnterior),
    emTeste: conta("teste"),
    assinantes: conta("pago"),
    vencidos: conta("expirado"),
    isentos: conta("isento"),
    bloqueados: conta("bloqueado"),
    receitaMes: receitaDe(mes),
    variacaoReceita: variacao(receitaDe(mes), receitaDe(mesAnterior)),
    porDia,
    porSemana,
    evolucao,
    conversao: {
      taxa: decididos.length ? convertidos / decididos.length : null,
      convertidos,
      naoConvertidos: decididos.length - convertidos,
    },
  };
}

export type Indicadores = ReturnType<typeof indicadores>;
