import { paisPorCodigo } from "@/lib/cadastro";
import { ESTADOS, ufDoTelefone } from "@/lib/ddd";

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
      (pagaram.has(c.negocioId) ||
        !c.testeAte ||
        new Date(c.testeAte) <= agora),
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
    porRegiao: clientesPorRegiao(clientes),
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

// ------------------------------------------------------------- Clientes por região

export type Regiao = {
  chave: string;
  /** Sigla do estado, código do país ou "?" (sem telefone). */
  sigla: string;
  nome: string;
  clientes: number;
  fracao: number;
};

/**
 * Clientes por estado, pelo DDD do telefone; de fora do Brasil, pelo país.
 * Os 6 maiores aparecem; o resto vira "Outros".
 */
export function clientesPorRegiao(clientes: Cliente[], maximo = 6): Regiao[] {
  const contagem = new Map<string, Omit<Regiao, "fracao">>();
  for (const c of clientes) {
    let chave: string;
    let sigla: string;
    let nome: string;
    if (!c.telefone) {
      [chave, sigla, nome] = ["sem", "?", "Sem telefone"];
    } else if (c.pais !== "BR") {
      [chave, sigla, nome] = [
        `pais-${c.pais}`,
        c.pais,
        paisPorCodigo(c.pais).nome,
      ];
    } else {
      const uf = ufDoTelefone(c.telefone);
      [chave, sigla, nome] = uf
        ? [uf, uf, ESTADOS[uf]]
        : ["ddd", "?", "DDD não identificado"];
    }
    const atual = contagem.get(chave);
    if (atual) atual.clientes++;
    else contagem.set(chave, { chave, sigla, nome, clientes: 1 });
  }

  const ordenadas = [...contagem.values()].sort(
    (a, b) => b.clientes - a.clientes || a.nome.localeCompare(b.nome, "pt-BR"),
  );
  const lista =
    ordenadas.length > maximo
      ? [
          ...ordenadas.slice(0, maximo - 1),
          {
            chave: "outros",
            sigla: "+",
            nome: `Outros (${ordenadas.length - maximo + 1})`,
            clientes: ordenadas
              .slice(maximo - 1)
              .reduce((s, r) => s + r.clientes, 0),
          },
        ]
      : ordenadas;
  const total = clientes.length || 1;
  return lista.map((r) => ({ ...r, fracao: r.clientes / total }));
}

// ------------------------------------------------------------------------ Avisos

export type AvisoAdmin = {
  id: string;
  tipo: "novo" | "teste" | "vencido";
  titulo: string;
  descricao: string;
  /** Quando o aviso surgiu (ISO): decide o que ainda não foi visto. */
  quando: string;
  /** "há 2 h", "ontem"... */
  tempo: string;
  href: string;
};

const DIA = 86_400_000;

function tempoDesde(d: Date, agora: Date) {
  const min = Math.max(0, Math.round((agora.getTime() - d.getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.round(h / 24);
  return dias === 1 ? "ontem" : `há ${dias} dias`;
}

function faltam(ate: Date, agora: Date) {
  const h = Math.round((ate.getTime() - agora.getTime()) / 3_600_000);
  if (h < 24)
    return h <= 1 ? "acaba em menos de 1 hora" : `acaba em ${h} horas`;
  const dias = Math.ceil(h / 24);
  return dias === 1 ? "acaba amanhã" : `acaba em ${dias} dias`;
}

/**
 * Avisos do sino do cabeçalho: cadastros das últimas 48 h, testes que acabam
 * em até 3 dias e acessos que venceram nos últimos 7 dias.
 */
export function avisosAdmin(
  clientes: Cliente[],
  agora = new Date(),
): AvisoAdmin[] {
  const avisos: AvisoAdmin[] = [];
  const doCliente = (c: Cliente) =>
    `/admin/clientes?busca=${encodeURIComponent(c.email)}`;

  for (const c of clientes) {
    const cadastro = new Date(c.cadastroEm);
    if (agora.getTime() - cadastro.getTime() <= 2 * DIA) {
      avisos.push({
        id: `novo-${c.usuarioId}`,
        tipo: "novo",
        titulo: `${c.nome} se cadastrou`,
        descricao: "Começou o teste grátis",
        quando: c.cadastroEm,
        tempo: tempoDesde(cadastro, agora),
        href: doCliente(c),
      });
    }
    if (!c.ate) continue;
    const ate = new Date(c.ate);
    if (c.situacao === "teste" && ate.getTime() - agora.getTime() <= 3 * DIA) {
      const inicio = new Date(
        Math.max(ate.getTime() - 3 * DIA, cadastro.getTime()),
      );
      avisos.push({
        id: `teste-${c.usuarioId}-${c.ate}`,
        tipo: "teste",
        titulo: `Teste de ${c.nome}`,
        descricao: `${faltam(ate, agora)}: bom momento para chamar`,
        quando: inicio.toISOString(),
        tempo: tempoDesde(inicio, agora),
        href: doCliente(c),
      });
    }
    if (
      c.situacao === "expirado" &&
      ate <= agora &&
      agora.getTime() - ate.getTime() <= 7 * DIA
    ) {
      avisos.push({
        id: `vencido-${c.usuarioId}-${c.ate}`,
        tipo: "vencido",
        titulo: `Acesso de ${c.nome} venceu`,
        descricao: c.pagamentos
          ? "Assinatura não renovada"
          : "Teste acabou sem assinatura",
        quando: c.ate,
        tempo: tempoDesde(ate, agora),
        href: doCliente(c),
      });
    }
  }

  return avisos.sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 20);
}
