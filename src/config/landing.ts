import { z } from "zod";

/**
 * Textos da página inicial (landing), editados pelo SuperAdmin em
 * /admin/landing. O que não foi salvo usa o padrão abaixo.
 *
 * Variáveis: {dias} = dias do teste grátis (em qualquer texto);
 * {preco} = preço do exemplo do bolo de pote (só no texto da seção do custo).
 */

export type Par = { titulo: string; texto: string };
export type Recurso = { titulo: string; texto: string; itens: string[] };
export type Pergunta = { pergunta: string; resposta: string };

export type ConteudoLanding = {
  seo: { titulo: string; descricao: string };
  topo: {
    selo: string;
    titulo: string;
    tituloDestaque: string;
    texto: string;
    botao: string;
    selos: string[];
  };
  custo: { rotulo: string; titulo: string; texto: string; rodape: string };
  passos: { rotulo: string; titulo: string; passos: Par[]; ultimo: string };
  recursos: {
    rotulo: string;
    titulo: string;
    texto: string;
    cards: Recurso[];
    emBreveTitulo: string;
    emBreveTexto: string;
    emBreve: string[];
    diferenciais: Par[];
  };
  planos: {
    rotulo: string;
    titulo: string;
    texto: string;
    etapas: Par[];
    botao: string;
    rodape: string;
  };
  duvidas: { rotulo: string; titulo: string; perguntas: Pergunta[] };
  final: { titulo: string; texto: string; botao: string };
};

export const LANDING_PADRAO: ConteudoLanding = {
  seo: {
    titulo: "foodlilly · Precificação para negócios de alimentação",
    descricao:
      "Calcule o preço certo de cada produto com todos os custos: ingredientes, embalagem, mão de obra, custos fixos e taxas. Teste {dias} dias grátis.",
  },
  topo: {
    selo: "Para confeitarias, padarias, lanchonetes e marmitarias",
    titulo: "Preço certo,",
    tituloDestaque: "lucro de verdade.",
    texto:
      "O foodlilly junta ingredientes, embalagem, mão de obra, custos fixos e taxas de cada produto e mostra o preço que garante a sua margem, no balcão e nos apps de entrega.",
    botao: "Começar meu teste grátis",
    selos: ["{dias} dias grátis", "Sem cartão de crédito", "Pagamento por Pix"],
  },
  custo: {
    rotulo: "O custo que ninguém vê",
    titulo: "O lucro que você imagina não é o lucro que sobra",
    texto:
      "Quem desconta só os ingredientes esquece mais da metade dos custos. Veja um bolo de pote vendido a {preco}:",
    rodape:
      "Números ilustrativos. O foodlilly faz essa conta com os seus custos, produto por produto.",
  },
  passos: {
    rotulo: "Como funciona",
    titulo: "Seu preço certo em 3 passos",
    passos: [
      {
        titulo: "Cadastre seus insumos",
        texto:
          "Com o preço que você paga e o tamanho da embalagem. O custo de cada grama ou unidade sai na hora, já com a perda.",
      },
      {
        titulo: "Monte a ficha técnica",
        texto:
          "Diga o que vai na receita, quanto rende e quanto tempo leva. Mão de obra, gás e energia entram sozinhos.",
      },
    ],
    ultimo: "Escolha a margem e veja o preço",
  },
  recursos: {
    rotulo: "Recursos",
    titulo: "Menos planilha, mais resultado",
    texto: "Tudo o que você precisa para precificar com segurança, num lugar só.",
    cards: [
      {
        titulo: "Fichas técnicas completas",
        texto:
          "Receitas e produtos com ingredientes, embalagens, mão de obra e equipamentos.",
        itens: [
          "Custo por porção e por kg",
          "CMV em tempo real",
          "Receitas dentro de produtos",
        ],
      },
      {
        titulo: "Preço certo em cada canal",
        texto:
          "Balcão, maquininha, revenda e apps de entrega, cada um com o seu preço.",
        itens: [
          "Margem que você escolhe",
          "Taxas de iFood, 99Food e Keeta",
          "Classificação da margem",
        ],
      },
      {
        titulo: "Custos fixos no lugar certo",
        texto:
          "Aluguel, energia, salários e sistemas entram no preço de cada produto.",
        itens: [
          "Alíquota de custo fixo",
          "Alerta quando passa do limite",
          "Resumo com gráficos",
        ],
      },
      {
        titulo: "Relatórios que mostram onde agir",
        texto: "Margens, custos e composição de todos os produtos de uma vez.",
        itens: ["Maior e menor margem", "Gráficos interativos", "Relatório em PDF"],
      },
    ],
    emBreveTitulo: "Em breve no foodlilly",
    emBreveTexto:
      "Novos módulos chegando, usando os mesmos cadastros que você já fez.",
    emBreve: [
      "Estoque e lista de compras",
      "Gestão financeira",
      "Produção",
      "Checklists da cozinha",
    ],
    diferenciais: [
      { titulo: "No celular e no computador", texto: "Sem instalar nada." },
      { titulo: "Seus dados protegidos", texto: "Acesso só com o seu login." },
      { titulo: "Comece em minutos", texto: "Já vem com valores de exemplo." },
    ],
  },
  planos: {
    rotulo: "Planos",
    titulo: "Teste {dias} dias. Depois, escolha.",
    texto: "Sem cartão de crédito e sem cobrança automática no fim do teste.",
    etapas: [
      { titulo: "Hoje", texto: "Crie a conta e use tudo, sem cartão." },
      { titulo: "Dia {dias}", texto: "O teste termina. Nada é cobrado sozinho." },
      { titulo: "Depois", texto: "Escolha um plano e pague por Pix." },
    ],
    botao: "Testar grátis por {dias} dias",
    rodape: "Sem fidelidade: você paga por Pix só quando quiser continuar.",
  },
  duvidas: {
    rotulo: "Dúvidas",
    titulo: "Perguntas frequentes",
    perguntas: [
      {
        pergunta: "Como funcionam os {dias} dias grátis?",
        resposta:
          "Você cria a conta e usa todos os recursos por {dias} dias, sem cartão de crédito. No fim do teste nada é cobrado automaticamente: se quiser continuar, escolhe um plano e paga por Pix.",
      },
      {
        pergunta: "Preciso entender de tecnologia?",
        resposta:
          "Não. Você preenche o que já sabe (o preço que paga nos ingredientes, quanto rende a receita, seus custos do mês) e o foodlilly faz as contas. Já vem com valores de exemplo para você ajustar.",
      },
      {
        pergunta: "Já uso planilha. Por que trocar?",
        resposta:
          "Na planilha, quando o preço do leite muda, você precisa refazer tudo. No foodlilly, o custo de todas as receitas e produtos que usam aquele ingrediente é recalculado na hora, com margem e preço para cada canal de venda.",
      },
      {
        pergunta: "Funciona no celular?",
        resposta:
          "Sim. O foodlilly funciona no navegador do celular, do tablet e do computador, sem instalar nada.",
      },
      {
        pergunta: "Como é feito o pagamento?",
        resposta:
          "Por Pix, mensalmente. Você paga quando quiser renovar: não existe cobrança automática nem fidelidade.",
      },
      {
        pergunta: "Meus dados estão seguros?",
        resposta:
          "Seus dados ficam guardados com segurança e só você tem acesso a eles com seu login. Não vendemos nem compartilhamos suas informações. Veja a nossa Política de Privacidade.",
      },
    ],
  },
  final: {
    titulo: "Descubra hoje quanto você lucra de verdade",
    texto:
      "Comece com os seus produtos de verdade. Em poucos minutos você sabe se o seu preço paga as contas.",
    botao: "Testar {dias} dias grátis",
  },
};

/** Limites de cada lista (a página foi desenhada para eles). */
export const LIMITES_LANDING = {
  selos: { min: 0, max: 4 },
  passos: { min: 2, max: 2 },
  cards: { min: 1, max: 6 },
  itens: { min: 0, max: 5 },
  emBreve: { min: 0, max: 8 },
  diferenciais: { min: 3, max: 3 },
  etapas: { min: 3, max: 3 },
  perguntas: { min: 1, max: 15 },
} as const;

const curto = (max = 120) =>
  z.string().trim().min(1, "Preencha todos os campos.").max(max, `Use até ${max} caracteres.`);
const longo = (max = 600) => curto(max);
const tag = z.string().trim().min(1, "Apague as etiquetas vazias.").max(60);
const lista = <T extends z.ZodType>(item: T, l: { min: number; max: number }) =>
  z.array(item).min(l.min).max(l.max);
const par = (t = 80, d = 300) => z.object({ titulo: curto(t), texto: longo(d) });

export const esquemaLanding = z.object({
  seo: z.object({ titulo: curto(70), descricao: longo(200) }),
  topo: z.object({
    selo: curto(90),
    titulo: curto(40),
    tituloDestaque: curto(40),
    texto: longo(320),
    botao: curto(40),
    selos: lista(curto(40), LIMITES_LANDING.selos),
  }),
  custo: z.object({ rotulo: curto(50), titulo: curto(90), texto: longo(300), rodape: longo(200) }),
  passos: z.object({
    rotulo: curto(50),
    titulo: curto(90),
    passos: lista(par(60, 240), LIMITES_LANDING.passos),
    ultimo: curto(60),
  }),
  recursos: z.object({
    rotulo: curto(50),
    titulo: curto(90),
    texto: longo(240),
    cards: lista(
      z.object({ titulo: curto(60), texto: longo(200), itens: lista(tag, LIMITES_LANDING.itens) }),
      LIMITES_LANDING.cards,
    ),
    emBreveTitulo: curto(60),
    emBreveTexto: longo(200),
    emBreve: lista(tag, LIMITES_LANDING.emBreve),
    diferenciais: lista(par(50, 80), LIMITES_LANDING.diferenciais),
  }),
  planos: z.object({
    rotulo: curto(50),
    titulo: curto(90),
    texto: longo(240),
    etapas: lista(par(30, 100), LIMITES_LANDING.etapas),
    botao: curto(40),
    rodape: longo(200),
  }),
  duvidas: z.object({
    rotulo: curto(50),
    titulo: curto(90),
    perguntas: lista(
      z.object({ pergunta: curto(140), resposta: longo(800) }),
      LIMITES_LANDING.perguntas,
    ),
  }),
  final: z.object({ titulo: curto(90), texto: longo(240), botao: curto(40) }),
}) satisfies z.ZodType<ConteudoLanding>;

/**
 * Junta o que foi salvo com o padrão: cada seção salva e válida substitui a
 * padrão; seção ausente ou inválida (ex.: campo novo que ainda não existia
 * quando foi salva) fica com o padrão.
 */
export function mesclarLanding(salvo: unknown): ConteudoLanding {
  const r = { ...LANDING_PADRAO };
  if (!salvo || typeof salvo !== "object") return r;
  const forma = esquemaLanding.shape;
  for (const chave of Object.keys(forma) as (keyof ConteudoLanding)[]) {
    const p = forma[chave].safeParse((salvo as Record<string, unknown>)[chave]);
    if (p.success) (r as Record<string, unknown>)[chave] = p.data;
  }
  return r;
}

/** Troca as variáveis do texto ({dias}, {preco}). */
export function preencher(texto: string, valores: Record<string, string | number>) {
  return texto.replace(/\{(\w+)\}/g, (m, k: string) =>
    k in valores ? String(valores[k]) : m,
  );
}
