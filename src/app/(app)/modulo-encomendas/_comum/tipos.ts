/** Tipos e regras das encomendas (puro: servidor e navegador). */

import type { DataImportante, EnderecoPartes } from "@/db/schema";

import type { FormaPagamento } from "../../modulo-financeiro/gastos-recebimentos/tipos";

export type { DataImportante, EnderecoPartes };
export type { FormaPagamento };
export type TipoEntrega = "retirada" | "entrega";
export type Producao = "aguardando" | "em_producao" | "pronto";
export type DescontoTipo = "valor" | "percentual";

export const PRODUCAO: Record<Producao, { rotulo: string; classe: string }> = {
  aguardando: { rotulo: "Aguardando", classe: "bg-muted text-muted-foreground" },
  em_producao: { rotulo: "Em produção", classe: "bg-highlight-soft text-highlight-foreground" },
  pronto: { rotulo: "Pronto", classe: "bg-primary-soft text-primary" },
};
export const ETAPAS_PRODUCAO: Producao[] = ["aguardando", "em_producao", "pronto"];

export const TIPOS_ENTREGA: Record<TipoEntrega, string> = {
  retirada: "Retirada",
  entrega: "Entrega",
};

export type Cliente = {
  id: string;
  nome: string;
  whatsapp: string | null;
  /** Texto do endereço (montado das partes). */
  endereco: string | null;
  enderecoPartes: EnderecoPartes | null;
  datas: DataImportante[];
};

export type ItemEncomenda = {
  fichaId: string | null;
  nome: string;
  quantidade: number;
  precoUnitario: number;
};

export type Encomenda = {
  id: string;
  numero: number;
  clienteId: string | null;
  /** Nome do cliente cadastrado (atual) ou o guardado no pedido. */
  clienteNome: string | null;
  clienteWhatsapp: string | null;
  dataPedido: string;
  dataEntrega: string;
  horaEntrega: string | null;
  tipoEntrega: TipoEntrega | null;
  endereco: string | null;
  producao: Producao;
  taxaEntrega: number;
  desconto: number;
  descontoTipo: DescontoTipo;
  valorRecebido: number;
  total: number;
  obsCliente: string | null;
  obsInterna: string | null;
  entregueEm: string | null;
  canceladaEm: string | null;
  itens: ItemEncomenda[];
  /** Forma do último recebimento (vai para o Financeiro). */
  formaPagamento: FormaPagamento | null;
  entregadorId: string | null;
  bairroId: string | null;
  /** Acerto com o entregador que pagou esta entrega. */
  acertoId: string | null;
  /** Comprovante de entrega. */
  recebidoPor: string | null;
  /** Endereço público da foto do comprovante. */
  comprovanteFoto: string | null;
  comprovanteObs: string | null;
};

/** Produto do Precificar que pode entrar na encomenda (preço da ficha). */
export type ProdutoCatalogo = { id: string; nome: string; preco: number | null };

export const ENDERECO_VAZIO: EnderecoPartes = { cep: "", rua: "", numero: "", bairro: "", cidade: "", uf: "", complemento: "" };

/** "12345678" -> "12345-678". */
export const mascaraCep = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

/** "Rua das Flores, 123 · Apto 2 · Centro · Fortaleza/CE · CEP 60000-000". */
export function textoEndereco(p: EnderecoPartes) {
  const rua = [p.rua.trim(), p.numero.trim()].filter(Boolean).join(", ");
  const cidade = [p.cidade.trim(), p.uf.trim().toUpperCase()].filter(Boolean).join("/");
  const cep = p.cep.replace(/\D/g, "");
  return [rua, p.complemento.trim(), p.bairro.trim(), cidade, cep.length === 8 ? `CEP ${mascaraCep(cep)}` : ""].filter(Boolean).join(" · ");
}

export const MESES_LONGOS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
/** "18 de dezembro" (+ " de 1990" quando há ano). */
export const textoData = (d: DataImportante) => `${d.dia} de ${MESES_LONGOS[d.mes - 1]}${d.ano ? ` de ${d.ano}` : ""}`;

export const LIMITES = {
  nome: 120,
  texto: 200,
  observacao: 1000,
  itens: 60,
  valor: 9_999_999.99,
  quantidade: 99_999,
  datas: 12,
};

const centavos = (v: number) => Math.round(v * 100) / 100;

/** Subtotal dos itens, desconto em R$, total. */
export function totais(e: {
  itens: Pick<ItemEncomenda, "quantidade" | "precoUnitario">[];
  taxaEntrega: number;
  desconto: number;
  descontoTipo: DescontoTipo;
}) {
  const subtotal = centavos(e.itens.reduce((s, i) => s + i.quantidade * i.precoUnitario, 0));
  const desconto = centavos(
    Math.min(subtotal, e.descontoTipo === "percentual" ? (subtotal * Math.min(e.desconto, 100)) / 100 : e.desconto),
  );
  return { subtotal, desconto, total: centavos(Math.max(0, subtotal - desconto + e.taxaEntrega)) };
}

export type Financeiro = "pendente" | "parcial" | "pago";
export const FINANCEIRO: Record<Financeiro, { rotulo: string; ponto: string }> = {
  pendente: { rotulo: "A receber", ponto: "bg-destructive" },
  parcial: { rotulo: "Sinal pago", ponto: "bg-highlight" },
  pago: { rotulo: "Pago", ponto: "bg-success" },
};

export function financeiro(e: Pick<Encomenda, "valorRecebido" | "total">): Financeiro {
  if (e.valorRecebido <= 0 && e.total > 0) return "pendente";
  return e.valorRecebido + 0.005 >= e.total ? "pago" : "parcial";
}

export type SituacaoEntrega = "a_entregar" | "atrasada" | "entregue" | "cancelada";
export const SITUACAO_ENTREGA: Record<SituacaoEntrega, { rotulo: string; classe: string }> = {
  a_entregar: { rotulo: "A entregar", classe: "bg-muted text-muted-foreground" },
  atrasada: { rotulo: "Atrasada", classe: "bg-destructive/10 text-destructive" },
  entregue: { rotulo: "Entregue", classe: "bg-success/10 text-success" },
  cancelada: { rotulo: "Cancelada", classe: "bg-muted text-muted-foreground line-through" },
};

export function situacaoEntrega(e: Pick<Encomenda, "entregueEm" | "canceladaEm" | "dataEntrega">, hoje: string): SituacaoEntrega {
  if (e.canceladaEm) return "cancelada";
  if (e.entregueEm) return "entregue";
  return e.dataEntrega < hoje ? "atrasada" : "a_entregar";
}

/** Ainda vai ser entregue (nem entregue, nem cancelada). */
export const pendenteDeEntrega = (e: Pick<Encomenda, "entregueEm" | "canceladaEm">) => !e.entregueEm && !e.canceladaEm;

// ------------------------------------------------------------------ Datas (AAAA-MM-DD, sem fuso)

export const hojeBr = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

export function somarDias(data: string, dias: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const diasEntre = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export const fimDoMes = (data: string) =>
  new Date(Date.UTC(+data.slice(0, 4), +data.slice(5, 7), 0)).toISOString().slice(0, 10);

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const diaDaSemana = (data: string) => SEMANA[new Date(`${data}T12:00:00Z`).getUTCDay()];
export const dataCurta = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;
export const dataBr = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;

/** Próxima ocorrência (a partir de hoje) de uma data importante e em quantos dias. */
export function proximaData(d: DataImportante, hoje: string) {
  const ano = +hoje.slice(0, 4);
  const montar = (a: number) => {
    const ultimo = new Date(Date.UTC(a, d.mes, 0)).getUTCDate();
    return `${a}-${String(d.mes).padStart(2, "0")}-${String(Math.min(d.dia, ultimo)).padStart(2, "0")}`;
  };
  let data = montar(ano);
  if (data < hoje) data = montar(ano + 1);
  return { data, dias: diasEntre(hoje, data), idade: d.ano ? +data.slice(0, 4) - d.ano : null };
}

/** Texto curto dos itens: "2× Bolo de pote, 1× Torta". */
export const resumoItens = (itens: Pick<ItemEncomenda, "nome" | "quantidade">[]) =>
  itens.map((i) => `${i.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}× ${i.nome}`).join(", ");

/** Link do WhatsApp (Brasil: DDI 55 quando vier só com DDD). */
export function linkWhatsapp(numero: string | null, texto?: string) {
  const d = (numero ?? "").replace(/\D/g, "");
  if (d.length < 10) return null;
  const completo = d.length <= 11 ? `55${d}` : d;
  return `https://wa.me/${completo}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}
