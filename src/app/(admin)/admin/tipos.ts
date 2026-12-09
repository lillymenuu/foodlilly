import type { ChavePlano } from "@/config/planos";
import { mascaraTelefone, paisPorCodigo } from "@/lib/cadastro";

export type Situacao = "bloqueado" | "isento" | "pago" | "teste" | "expirado";

/** Cliente como chega ao navegador (datas em ISO). */
export type Cliente = {
  usuarioId: string;
  nome: string;
  email: string;
  telefone: string | null;
  pais: string;
  cadastroEm: string;
  /** Null só se o usuário ainda não tem negócio (não deveria acontecer). */
  negocioId: string | null;
  negocioNome: string | null;
  plano: ChavePlano;
  testeAte: string | null;
  pagoAte: string | null;
  isento: boolean;
  bloqueado: boolean;
  situacao: Situacao;
  /** Fim do teste ou do plano, conforme a situação. */
  ate: string | null;
  dias: number | null;
  totalPago: number;
  pagamentos: number;
};

export type PagamentoAdmin = {
  id: string;
  negocioId: string;
  cliente: string;
  email: string | null;
  plano: ChavePlano;
  valor: number;
  meses: number;
  /** "AAAA-MM-DD". */
  pagoEm: string;
  acessoAte: string;
  origem: "manual" | "pix";
  observacao: string | null;
};

export const SITUACOES: Record<
  Situacao,
  { rotulo: string; plural: string; classe: string; ponto: string }
> = {
  teste: {
    rotulo: "Em teste",
    plural: "Em teste",
    classe: "bg-highlight-soft text-highlight-foreground",
    ponto: "bg-highlight-strong",
  },
  pago: {
    rotulo: "Assinante",
    plural: "Assinantes",
    classe: "bg-success/12 text-success",
    ponto: "bg-success",
  },
  expirado: {
    rotulo: "Vencido",
    plural: "Vencidos",
    classe: "bg-destructive/10 text-destructive",
    ponto: "bg-destructive",
  },
  isento: {
    rotulo: "Isento",
    plural: "Isentos",
    classe: "bg-primary-soft text-primary",
    ponto: "bg-primary",
  },
  bloqueado: {
    rotulo: "Bloqueado",
    plural: "Bloqueados",
    classe: "bg-foreground text-background",
    ponto: "bg-foreground",
  },
};

const FUSO = "America/Sao_Paulo";

export const dataCurta = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: FUSO });

/** "09/12/2026 às 14:05". */
export const dataHora = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR", { timeZone: FUSO })} às ${d.toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" })}`;
};

/** "2026-12-09" -> "09/12/2026" (datas sem hora, sem fuso). */
export const diaParaTexto = (dia: string) =>
  dia.split("-").reverse().join("/");

/** Telefone para exibir: "(11) 98765-4321" no Brasil, "+351 912345678" nos outros países. */
export function telefoneTexto(tel: string | null, pais: string) {
  if (!tel) return "";
  return pais === "BR"
    ? mascaraTelefone(tel, pais)
    : `+${paisPorCodigo(pais).ddi} ${tel}`;
}

/** Link do WhatsApp para o telefone do cliente (o telefone é gravado sem o DDI). */
export function linkWhatsapp(tel: string | null, pais: string, texto?: string) {
  if (!tel) return null;
  const numero = `${paisPorCodigo(pais).ddi}${tel.replace(/\D/g, "")}`;
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

/** Soma meses a um dia "AAAA-MM-DD" (no fim do mês, usa o último dia: 31/01 + 1 = 28/02). */
function somarMesesDia(dia: string, meses: number) {
  const [a, m, d] = dia.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/**
 * Novo vencimento do plano: `meses` depois de `base`, no fim do dia (horário
 * de Brasília). Mesma regra no servidor e na prévia do modal.
 */
export function vencimentoApos(base: Date, meses: number) {
  const dia = base.toLocaleDateString("en-CA", { timeZone: FUSO });
  return new Date(`${somarMesesDia(dia, meses)}T23:59:59-03:00`);
}
