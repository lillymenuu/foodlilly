import type { TipoFicha } from "@/app/(app)/modulo-precificacao/receitas/calculo";

/*
 * Ficha de produção: a ficha técnica sem custos, para o colaborador produzir.
 * Contas puras (servidor e navegador).
 */

export const BASE_PRODUCAO = "/modulo-producao/ficha-tecnica";

export type GrupoLinha = "receita" | "ingrediente" | "embalagem";

export type LinhaFicha = {
  grupo: GrupoLinha;
  nome: string;
  /** Quantidade para 1 receita (rendimento da ficha). */
  quantidade: number;
  /** Unidade do insumo (g, kg, ml, l, unidade, cm, m) ou "g"/"unidade" na receita vinculada. */
  unidade: string;
  /** Receita vinculada: id da ficha e a fração dela usada em 1 receita desta (nulo = sem peso). */
  fichaId?: string;
  fracao?: number | null;
};

export type Pendencia = "itens" | "preparo" | "foto" | "peso";
export const PENDENCIAS: Record<Pendencia, string> = {
  itens: "Sem ingredientes",
  preparo: "Sem modo de preparo",
  foto: "Sem foto",
  peso: "Sem peso total",
};

export type FichaProducao = {
  id: string;
  tipo: TipoFicha;
  nome: string;
  categoria: string | null;
  foto: string | null;
  rendimento: number;
  pesoTotalG: number | null;
  /** Gravado na receita ou somado de mão de obra + equipamentos. */
  tempoMin: number | null;
  passos: string[];
  itens: LinhaFicha[];
  equipamentos: { nome: string; minutos: number }[];
  atualizadoEm: string;
  pendencias: Pendencia[];
};

export type OpcoesImpressao = {
  /** Quantas receitas produzir (multiplica rendimento e quantidades). */
  lotes: number;
  /** Junta as fichas das receitas usadas (massas, recheios), na quantidade que esta produção pede. */
  comReceitas: boolean;
  /** 2 fichas por folha A4 (metade cada) ou 1. */
  porFolha: 1 | 2;
};

/** Uma ficha na impressão, com o fator sobre 1 receita e para quem ela é usada. */
export type FichaNaFolha = {
  ficha: FichaProducao;
  fator: number;
  /** Fichas que usam esta (quando entrou pelas "receitas usadas"). */
  para?: string[];
};

const ROTULO_UNIDADE: Record<string, string> = {
  unidade: "un",
  g: "g",
  kg: "kg",
  ml: "ml",
  l: "L",
  cm: "cm",
  m: "m",
};

/** "1.250 g" -> "1,25 kg"; "0,5 kg" -> "500 g". Casas conforme a unidade. */
export function formatarQuantidade(quantidade: number, unidade: string) {
  let v = quantidade;
  let u = unidade;
  if (u === "g" && v >= 1000) [v, u] = [v / 1000, "kg"];
  else if (u === "ml" && v >= 1000) [v, u] = [v / 1000, "l"];
  else if (u === "kg" && v < 1) [v, u] = [v * 1000, "g"];
  else if (u === "l" && v < 1) [v, u] = [v * 1000, "ml"];
  const casas =
    u === "kg" || u === "l" || u === "m"
      ? 3
      : u === "unidade"
        ? 2
        : v < 10
          ? 1
          : 0;
  return {
    numero: v.toLocaleString("pt-BR", { maximumFractionDigits: casas }),
    unidade: ROTULO_UNIDADE[u] ?? u,
  };
}

export const textoQuantidade = (quantidade: number, unidade: string) => {
  const q = formatarQuantidade(quantidade, unidade);
  return `${q.numero} ${q.unidade}`;
};

export const formatarNumero = (n: number, casas = 2) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** "45 min", "1 h 20 min". */
export function formatarTempo(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * Fichas da impressão: as escolhidas (no fator dos lotes) e, com `comReceitas`,
 * as receitas que elas usam (e as que essas usam), no fator que a produção pede.
 * Uma receita usada por várias fichas aparece uma vez, com as quantidades somadas.
 */
export function montarFichasDaFolha(
  escolhidas: FichaProducao[],
  todas: FichaProducao[],
  opcoes: OpcoesImpressao,
): FichaNaFolha[] {
  const principais = escolhidas.map((ficha) => ({ ficha, fator: opcoes.lotes }));
  if (!opcoes.comReceitas) return principais;

  const porId = new Map(todas.map((f) => [f.id, f]));
  const usadas = new Map<string, FichaNaFolha>();
  const escolhidasIds = new Set(escolhidas.map((f) => f.id));

  const visitar = (ficha: FichaProducao, fator: number, profundidade: number) => {
    if (profundidade > 10) return; // vínculos circulares são bloqueados; só por segurança
    for (const linha of ficha.itens) {
      if (!linha.fichaId || !linha.fracao) continue;
      const ref = porId.get(linha.fichaId);
      if (!ref || escolhidasIds.has(ref.id)) continue;
      const f = fator * linha.fracao;
      const atual = usadas.get(ref.id);
      if (atual) {
        atual.fator += f;
        if (!atual.para!.includes(ficha.nome)) atual.para!.push(ficha.nome);
      } else usadas.set(ref.id, { ficha: ref, fator: f, para: [ficha.nome] });
      visitar(ref, f, profundidade + 1);
    }
  };
  for (const p of principais) visitar(p.ficha, p.fator, 0);
  return [...principais, ...usadas.values()];
}

/**
 * Distribui as fichas nas folhas A4: com 2 por folha, cada uma ocupa metade;
 * a que não cabe na metade (`cheias`) fica com a folha inteira.
 */
export function montarFolhas(
  fichas: FichaNaFolha[],
  porFolha: 1 | 2,
  cheias: ReadonlySet<string>,
): { metade: boolean; fichas: FichaNaFolha[] }[] {
  const folhas: { metade: boolean; fichas: FichaNaFolha[] }[] = [];
  let aberta: { metade: boolean; fichas: FichaNaFolha[] } | null = null;
  for (const f of fichas) {
    if (porFolha === 1 || cheias.has(f.ficha.id)) {
      folhas.push({ metade: false, fichas: [f] });
      aberta = null; // mantém a ordem: a próxima começa outra folha
      continue;
    }
    if (aberta && aberta.fichas.length < 2) aberta.fichas.push(f);
    else {
      aberta = { metade: true, fichas: [f] };
      folhas.push(aberta);
    }
  }
  return folhas;
}
