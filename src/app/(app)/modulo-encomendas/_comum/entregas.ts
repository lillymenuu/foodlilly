/** Regras das entregas (puro: servidor e navegador). */

import type { ConfigEntregas, EnderecoPartes } from "@/db/schema";

import { textoEndereco } from "./tipos";

export type { ConfigEntregas };
export type ModoEntregador = "fixo" | "bairro" | "diaria";

export type Entregador = {
  id: string;
  nome: string;
  telefone: string | null;
  modo: ModoEntregador;
  valorEntrega: number;
  diaria: number;
  observacao: string | null;
  ativo: boolean;
};

export type Bairro = { id: string; nome: string; taxa: number; pagamento: number | null };

/** O que as telas precisam para entregas (modal da encomenda e Entregas). */
export type ContextoEntrega = {
  entregadores: Entregador[];
  bairros: Bairro[];
  config: ConfigEntregas;
};

export const MODOS_ENTREGADOR: Record<ModoEntregador, { rotulo: string; curto: string }> = {
  fixo: { rotulo: "Valor fixo por entrega", curto: "Valor fixo" },
  bairro: { rotulo: "Valor por bairro", curto: "Por bairro" },
  diaria: { rotulo: "Diária + valor por entrega", curto: "Diária + entrega" },
};

export const MODOS_TAXA: Record<ConfigEntregas["modo"], { rotulo: string; descricao: string }> = {
  manual: { rotulo: "Manual", descricao: "Você digita a taxa em cada encomenda." },
  fixa: { rotulo: "Taxa fixa", descricao: "O mesmo valor para qualquer endereço." },
  bairro: { rotulo: "Por bairro", descricao: "Cada bairro tem a sua taxa." },
  distancia: { rotulo: "Por distância", descricao: "Faixas de km a partir do seu endereço." },
};

export const CONFIG_ENTREGAS_PADRAO: ConfigEntregas = {
  modo: "manual",
  taxaFixa: 0,
  origem: null,
  faixas: [
    { ateKm: 3, taxa: 5 },
    { ateKm: 6, taxa: 8 },
    { ateKm: 10, taxa: 12 },
  ],
};

export function configCompleta(c: Partial<ConfigEntregas> | null | undefined): ConfigEntregas {
  return {
    ...CONFIG_ENTREGAS_PADRAO,
    ...(c ?? {}),
    faixas: [...(c?.faixas ?? CONFIG_ENTREGAS_PADRAO.faixas)].sort((a, b) => a.ateKm - b.ateKm),
  };
}

const sem = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Bairro cadastrado com o mesmo nome (sem acento nem maiúsculas). */
export const bairroPorNome = (bairros: Bairro[], nome: string | null | undefined) =>
  nome ? (bairros.find((b) => sem(b.nome) === sem(nome)) ?? null) : null;

/** Distância em linha reta (km) entre duas coordenadas. */
export function distanciaKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = 6371;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/** Taxa da faixa que cobre a distância (null = fora das faixas). */
export function taxaPorDistancia(config: ConfigEntregas, km: number) {
  return config.faixas.find((f) => km <= f.ateKm)?.taxa ?? null;
}

export const coordenadas = (p: EnderecoPartes | null | undefined) =>
  p && typeof p.lat === "number" && typeof p.lon === "number" ? { lat: p.lat, lon: p.lon } : null;

// ------------------------------------------------------------------ Pagamento do entregador

/** Uma entrega que conta para o acerto (encomenda entregue ou lançamento avulso). */
export type EntregaAcerto = {
  id: string;
  tipo: "encomenda" | "avulsa";
  entregadorId: string;
  /** Dia da entrega (AAAA-MM-DD, Brasília). */
  data: string;
  quantidade: number;
  /** Quanto o entregador recebe por ela (sem diária). */
  valor: number;
  acertoId: string | null;
  /** Texto curto para listas e PDF. */
  descricao: string;
};

/** Valor de uma encomenda entregue para o entregador. */
export function pagamentoEncomenda(e: Entregador, bairro: Bairro | null) {
  if (e.modo === "bairro" && bairro?.pagamento != null) return bairro.pagamento;
  return e.valorEntrega;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Situação do entregador no período: o que já foi acertado (pelos acertos que pagaram
 * entregas do período) e o que falta (entregas pendentes + diárias dos dias pendentes).
 * Dia já coberto por um acerto não paga diária de novo.
 */
export function situacaoAcerto(
  e: Entregador,
  entregas: EntregaAcerto[],
  acertos: { id: string; valor: number }[],
) {
  const minhas = entregas.filter((x) => x.entregadorId === e.id);
  const pendentes = minhas.filter((x) => !x.acertoId);
  const diasPagos = new Set(minhas.filter((x) => x.acertoId).map((x) => x.data));
  const diasPendentes = e.modo === "diaria" ? [...new Set(pendentes.map((x) => x.data))].filter((d) => !diasPagos.has(d)).sort() : [];
  const idsAcertos = new Set(minhas.map((x) => x.acertoId).filter(Boolean));
  const pago = centavos(acertos.filter((a) => idsAcertos.has(a.id)).reduce((s, a) => s + a.valor, 0));
  const semDiaria = centavos(pendentes.reduce((s, x) => s + x.valor, 0));
  const saldo = centavos(semDiaria + diasPendentes.length * e.diaria);
  return {
    entregas: minhas.reduce((s, x) => s + x.quantidade, 0),
    pendentes,
    diasPendentes,
    semDiaria,
    pago,
    saldo,
    devido: centavos(pago + saldo),
  };
}

// ------------------------------------------------------------------ Mapa

/** Endereço do jeito que os mapas entendem melhor ("Rua, 10, Bairro, Cidade/UF, 00000-000"). */
export const enderecoParaMapa = (t: string) => t.replace(/\s+·\s+/g, ", ").replace(/CEP\s*/i, "");

/** Parada da rota: endereço em texto. */
export type Parada = { endereco: string };

/** Rota no Google Maps (até 9 paradas no meio; sem origem, sai de onde o aparelho está). */
export function rotaGoogle(origem: string | null, paradas: Parada[]) {
  const destino = paradas[paradas.length - 1];
  const meio = paradas.slice(0, -1);
  const q = new URLSearchParams({ api: "1", destination: enderecoParaMapa(destino.endereco), travelmode: "driving" });
  if (origem) q.set("origin", enderecoParaMapa(origem));
  if (meio.length) q.set("waypoints", meio.map((p) => enderecoParaMapa(p.endereco)).join("|"));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/** Máximo de paradas num link do Google Maps (9 no caminho + o destino). */
export const PARADAS_POR_ROTA = 10;

export const linkWaze = (endereco: string) => `https://waze.com/ul?q=${encodeURIComponent(enderecoParaMapa(endereco))}&navigate=yes`;

export const origemTexto = (c: ConfigEntregas) => (c.origem ? textoEndereco(c.origem) : null);

/** Dia (AAAA-MM-DD) em Brasília de um instante ISO. */
export const diaBrasilia = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/** "14/12 às 15:30" em Brasília. */
export const momentoBr = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    .format(new Date(iso))
    .replace(",", " às");

// ------------------------------------------------------------------ Entregas para o acerto

export type Avulsa = {
  id: string;
  data: string;
  canal: string | null;
  entregadorId: string;
  quantidade: number;
  valor: number;
  porBairro: { nome: string; quantidade: number; valor: number }[] | null;
  acertoId: string | null;
};

export type Acerto = {
  id: string;
  entregadorId: string;
  inicio: string;
  fim: string;
  entregas: number;
  diarias: number;
  valor: number;
  criadoEm: string;
};

/** Encomenda que entra no acerto (só o que interessa ao pagamento). */
type EncomendaAcerto = {
  id: string;
  numero: number;
  clienteNome: string | null;
  entregadorId: string | null;
  bairroId: string | null;
  entregueEm: string | null;
  canceladaEm: string | null;
  acertoId: string | null;
};

/**
 * Entregas que contam para o pagamento dos entregadores: encomendas entregues
 * (pelo dia da entrega em Brasília) e lançamentos avulsos, dentro do período.
 */
export function entregasParaAcerto(
  encomendas: EncomendaAcerto[],
  avulsas: Avulsa[],
  ctx: Pick<ContextoEntrega, "entregadores" | "bairros">,
  inicio: string,
  fim: string,
): EntregaAcerto[] {
  const porId = new Map(ctx.entregadores.map((e) => [e.id, e]));
  const bairros = new Map(ctx.bairros.map((b) => [b.id, b]));
  const lista: EntregaAcerto[] = [];
  for (const e of encomendas) {
    if (!e.entregadorId || !e.entregueEm || e.canceladaEm) continue;
    const ent = porId.get(e.entregadorId);
    const data = diaBrasilia(e.entregueEm);
    if (!ent || data < inicio || data > fim) continue;
    const bairro = e.bairroId ? (bairros.get(e.bairroId) ?? null) : null;
    lista.push({
      id: e.id,
      tipo: "encomenda",
      entregadorId: ent.id,
      data,
      quantidade: 1,
      valor: pagamentoEncomenda(ent, bairro),
      acertoId: e.acertoId,
      descricao: [`Encomenda #${e.numero}`, e.clienteNome, bairro?.nome].filter(Boolean).join(" · "),
    });
  }
  for (const a of avulsas) {
    if (a.data < inicio || a.data > fim || !porId.has(a.entregadorId)) continue;
    lista.push({
      id: a.id,
      tipo: "avulsa",
      entregadorId: a.entregadorId,
      data: a.data,
      quantidade: a.quantidade,
      valor: a.valor,
      acertoId: a.acertoId,
      descricao: `Avulsas${a.canal ? ` · ${a.canal}` : ""} · ${a.quantidade} ${a.quantidade === 1 ? "entrega" : "entregas"}`,
    });
  }
  return lista.sort((a, b) => a.data.localeCompare(b.data));
}

/** "R$ 5,00 por entrega", "Diária R$ 50,00 + R$ 3,00 por entrega"... */
export function textoPagamento(e: Entregador, moeda: (v: number) => string) {
  if (e.modo === "diaria") return `Diária ${moeda(e.diaria)} + ${moeda(e.valorEntrega)} por entrega`;
  if (e.modo === "bairro") return `Por bairro (padrão ${moeda(e.valorEntrega)})`;
  return `${moeda(e.valorEntrega)} por entrega`;
}

/** "AAAA-MM-DDTHH:MM" de agora em Brasília (para o CampoDataHora). */
export function agoraBrasilia() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Instante ISO -> "AAAA-MM-DDTHH:MM" em Brasília. */
export function paraCampoBrasilia(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}
