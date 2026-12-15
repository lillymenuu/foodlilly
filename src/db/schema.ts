// Tabelas do banco (Drizzle).
// Depois de alterar este arquivo: `npm run db:generate` e `npm run db:migrate`.

import { sql } from "drizzle-orm";

import type { ConfigTabela, NutricaoInsumo } from "@/lib/nutricao";
import type { ConfigEtiquetas } from "@/lib/etiquetas";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------- Acesso (Better Auth)
// Nomes dos campos (chaves JS) seguem o Better Auth; tabelas e colunas em português.

export const usuarios = pgTable("usuarios", {
  id: text().primaryKey(),
  name: text("nome").notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verificado").notNull().default(false),
  image: text("imagem"),
  createdAt: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("atualizado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
  // Campos do cadastro
  telefone: text(),
  cpf: text(),
  pais: text().notNull().default("BR"),
  codigoIndicacao: text("codigo_indicacao"),
  /** Quando aceitou os Termos de Uso e a Política de Privacidade. */
  termosAceitosEm: timestamp("termos_aceitos_em", { withTimezone: true }),
});

export const sessoes = pgTable(
  "sessoes",
  {
    id: text().primaryKey(),
    expiresAt: timestamp("expira_em", { withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text("ip"),
    userAgent: text("navegador"),
    userId: text("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
  },
  (t) => [index("sessoes_usuario_idx").on(t.userId)],
);

/** Formas de entrar de cada usuário (senha ou Google). */
export const contasAcesso = pgTable(
  "contas_acesso",
  {
    id: text().primaryKey(),
    accountId: text("conta_id").notNull(),
    providerId: text("provedor").notNull(),
    userId: text("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expira_em", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expira_em", {
      withTimezone: true,
    }),
    scope: text("escopo"),
    password: text("senha_hash"),
    createdAt: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("contas_acesso_usuario_idx").on(t.userId)],
);

export const verificacoes = pgTable(
  "verificacoes",
  {
    id: text().primaryKey(),
    identifier: text("identificador").notNull(),
    value: text("valor").notNull(),
    expiresAt: timestamp("expira_em", { withTimezone: true }).notNull(),
    createdAt: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("verificacoes_identificador_idx").on(t.identifier)],
);

export const PLANOS = ["basico", "completo"] as const;

/** Negócio do cliente (lanchonete, confeitaria...). Toda informação pertence a um negócio. */
export const negocios = pgTable("negocios", {
  id: uuid().primaryKey().defaultRandom(),
  nome: text().notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
  /** Dono do negócio (um negócio por usuário). */
  usuarioId: text("usuario_id")
    .unique()
    .references(() => usuarios.id, { onDelete: "set null" }),
  /** Plano escolhido (ou de interesse, durante o teste). */
  plano: text({ enum: PLANOS }).notNull().default("basico"),
  /** Fim do teste grátis de 7 dias. */
  testeAte: timestamp("teste_ate", { withTimezone: true }),
  /** Acesso pago até esta data (renovado pelo Pix). */
  pagoAte: timestamp("pago_ate", { withTimezone: true }),
  /** Acesso liberado sem cobrança (ex.: o dono do sistema). */
  isento: boolean().notNull().default(false),
  /** Acesso suspenso pelo SuperAdmin (vale mesmo com teste ou plano em dia). */
  bloqueado: boolean().notNull().default(false),
  /** Quando os equipamentos padrão foram criados (null = ainda não). Evita recriá-los se o cliente excluir. */
  equipamentosPadraoEm: timestamp("equipamentos_padrao_em", {
    withTimezone: true,
  }),
  /** Idem para os funcionários padrão. */
  funcionariosPadraoEm: timestamp("funcionarios_padrao_em", {
    withTimezone: true,
  }),
  /** Idem para as categorias de insumo padrão. */
  categoriasInsumoPadraoEm: timestamp("categorias_insumo_padrao_em", {
    withTimezone: true,
  }),
  /** Quando as categorias financeiras padrão foram criadas (null = ainda não). */
  categoriasFinanceirasPadraoEm: timestamp("categorias_financeiras_padrao_em", {
    withTimezone: true,
  }),
  /** Relatórios: margem de lucro que o negócio quer atingir (%). */
  margemMeta: numeric("margem_meta", { precision: 5, scale: 2, mode: "number" })
    .notNull()
    .default(30),
  /** Estoque > Etiquetas: papel, colunas e campos impressos (null = padrão). */
  etiquetasConfig: jsonb("etiquetas_config").$type<ConfigEtiquetas>(),
  /** Encomendas > Entregas: como a taxa é cobrada e de onde saem as entregas (null = manual). */
  entregasConfig: jsonb("entregas_config").$type<ConfigEntregas>(),
});

/**
 * Precificar > Dados de entrada: parâmetros usados nos cálculos de custo.
 * Um registro por negócio. Campos nulos = ainda não preenchidos.
 */
export const dadosEntrada = pgTable("dados_entrada", {
  negocioId: uuid("negocio_id")
    .primaryKey()
    .references(() => negocios.id, { onDelete: "cascade" }),

  // Custos gerais
  energiaKwh: numeric("energia_kwh", {
    precision: 10,
    scale: 4,
    mode: "number",
  }),
  gasPreco: numeric("gas_preco", { precision: 10, scale: 2, mode: "number" }),
  gasPesoKg: numeric("gas_peso_kg", { precision: 8, scale: 3, mode: "number" }),

  // Taxas (%)
  taxaIfood: numeric("taxa_ifood", { precision: 5, scale: 2, mode: "number" }),
  taxa99food: numeric("taxa_99food", {
    precision: 5,
    scale: 2,
    mode: "number",
  }),
  taxaKeeta: numeric("taxa_keeta", { precision: 5, scale: 2, mode: "number" }),
  taxaCredito: numeric("taxa_credito", {
    precision: 5,
    scale: 2,
    mode: "number",
  }),
  aliquotaImposto: numeric("aliquota_imposto", {
    precision: 5,
    scale: 2,
    mode: "number",
  }),

  // Horas trabalhadas
  diasMes: integer("dias_mes"),
  horasDia: numeric("horas_dia", { precision: 4, scale: 2, mode: "number" }),

  atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

const moeda = (nome: string) =>
  numeric(nome, { precision: 12, scale: 2, mode: "number" });

/**
 * Precificar > Custeio: receita e custos fixos mensais. Um registro por negócio.
 * Campos nulos = ainda não preenchidos.
 */
export const custeio = pgTable("custeio", {
  negocioId: uuid("negocio_id")
    .primaryKey()
    .references(() => negocios.id, { onDelete: "cascade" }),

  receitaBruta: moeda("receita_bruta"),

  // Energia e infraestrutura
  aluguel: moeda("aluguel"),
  energia: moeda("energia"),
  agua: moeda("agua"),
  gas: moeda("gas"),
  internet: moeda("internet"),
  telefone: moeda("telefone"),

  // Funcionários
  salarios: moeda("salarios"),
  proLabore: moeda("pro_labore"),

  // Sistemas
  sistemas: moeda("sistemas"),
  mensalidadeIfood: moeda("mensalidade_ifood"),

  // Serviços
  marketing: moeda("marketing"),
  contador: moeda("contador"),
  motoboy: moeda("motoboy"),

  atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Custos fixos livres do Custeio ("Custos extras"). Vários por negócio. */
export const custosExtras = pgTable(
  "custos_extras",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    descricao: text().notNull(),
    valor: moeda("valor").notNull(),
    ordem: integer().notNull().default(0),
  },
  (t) => [index("custos_extras_negocio_idx").on(t.negocioId)],
);

/** Precificar > Equipamentos: máquinas usadas no preparo (custo de energia ou gás). */
export const equipamentos = pgTable(
  "equipamentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    tipo: text({ enum: ["eletrico", "gas"] }).notNull(),
    /** Elétricos: potência em watts. */
    potenciaW: numeric("potencia_w", {
      precision: 10,
      scale: 2,
      mode: "number",
    }),
    /** A gás: consumo em kg por hora. */
    vazaoKgH: numeric("vazao_kg_h", {
      precision: 10,
      scale: 4,
      mode: "number",
    }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("equipamentos_negocio_idx").on(t.negocioId)],
);

/** Precificar > Funcionários: equipe e salário bruto mensal (custo de mão de obra). */
export const funcionarios = pgTable(
  "funcionarios",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    /** Nome ou função (ex.: "Confeiteira"). */
    nome: text().notNull(),
    /** Salário bruto mensal, sem encargos. */
    salario: moeda("salario").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("funcionarios_negocio_idx").on(t.negocioId)],
);

/** Categorias dos insumos. `sistema` = criada pelo foodlilly, não pode ser editada nem excluída. */
export const categoriasInsumo = pgTable(
  "categorias_insumo",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    sistema: boolean().notNull().default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // Nome único por negócio, sem diferenciar maiúsculas.
  (t) => [
    uniqueIndex("categorias_insumo_nome_unico").on(
      t.negocioId,
      sql`lower(${t.nome})`,
    ),
  ],
);

export const UNIDADES = ["unidade", "g", "kg", "ml", "l", "cm", "m"] as const;

/** Precificar > Insumos: matérias-primas, ingredientes e embalagens. */
export const insumos = pgTable(
  "insumos",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    /** No action: a categoria só pode ser excluída depois de mover os insumos (checado no fim do comando, então excluir o negócio inteiro funciona). */
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categoriasInsumo.id, { onDelete: "no action" }),
    nome: text().notNull(),
    codigoBarras: text("codigo_barras"),
    /** Volume bruto comprado, na `unidade`. */
    volume: numeric({ precision: 12, scale: 3, mode: "number" }).notNull(),
    unidade: text({ enum: UNIDADES }).notNull(),
    /** Custo médio pago pelo volume bruto. */
    custo: moeda("custo").notNull(),
    /** Fator de perda em % (casca, aparas, evaporação...). */
    perda: numeric({ precision: 5, scale: 2, mode: "number" })
      .notNull()
      .default(0),
    /** Informação nutricional por 100 g/ml (rótulo ou TACO); nulo = não informada. */
    nutricao: jsonb().$type<NutricaoInsumo>(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("insumos_negocio_idx").on(t.negocioId),
    index("insumos_categoria_idx").on(t.categoriaId),
  ],
);

export const TIPOS_FICHA = ["massa", "recheio", "produto"] as const;

/** Categorias de massas, recheios e produtos (cada tipo tem as suas). */
export const categoriasFicha = pgTable(
  "categorias_ficha",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    tipo: text({ enum: TIPOS_FICHA }).notNull(),
    nome: text().notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("categorias_ficha_nome_unico").on(
      t.negocioId,
      t.tipo,
      sql`lower(${t.nome})`,
    ),
  ],
);

/**
 * Ficha técnica: receitas (massa, recheio) e produtos. A composição fica em
 * `ficha_itens`; os custos são calculados (não ficam gravados).
 */
export const fichas = pgTable(
  "fichas",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    tipo: text({ enum: TIPOS_FICHA }).notNull(),
    nome: text().notNull(),
    /** Sem categoria quando a categoria é excluída. */
    categoriaId: uuid("categoria_id").references(() => categoriasFicha.id, {
      onDelete: "set null",
    }),
    /** Quantas porções/unidades a ficha rende. */
    rendimento: numeric({ precision: 10, scale: 2, mode: "number" })
      .notNull()
      .default(1),
    /** Peso final pronto, em gramas (base do custo por kg e do uso em outras fichas). */
    pesoTotalG: numeric("peso_total_g", {
      precision: 12,
      scale: 2,
      mode: "number",
    }),
    tempoPreparoMin: integer("tempo_preparo_min"),
    /** Produtos: margem de lucro desejada sobre o preço (%). */
    margem: numeric({ precision: 5, scale: 2, mode: "number" }),
    /** Produtos: margem para revenda (%); nulo = padrão. */
    margemRevenda: numeric("margem_revenda", {
      precision: 5,
      scale: 2,
      mode: "number",
    }),
    /** Produtos: preço que o negócio decidiu cobrar (acima ou abaixo do calculado); nulo = o calculado. */
    precoFinal: numeric("preco_final", { precision: 12, scale: 2, mode: "number" }),
    /** Produtos: false = embalagem fora do preço (venda no balcão sem cobrar a embalagem). */
    embalagemNoPreco: boolean("embalagem_no_preco").notNull().default(true),
    /** Produtos: "margem" = embalagem no custo com a margem do produto; "repassar" = repassada à parte. */
    embalagemCobranca: text("embalagem_cobranca", {
      enum: ["margem", "repassar"],
    })
      .notNull()
      .default("margem"),
    /** Produtos: margem sobre a embalagem repassada (%); 0 = só custo + impostos. */
    margemEmbalagem: numeric("margem_embalagem", {
      precision: 5,
      scale: 2,
      mode: "number",
    })
      .notNull()
      .default(0),
    favorito: boolean().notNull().default(false),
    /** Passos do modo de preparo, em ordem. */
    modoPreparo: jsonb("modo_preparo").$type<string[]>().notNull().default([]),
    /** Caminho da foto no R2 (`negocios/<negócio>/fichas/<ficha>/<arquivo>.webp`); nulo = sem foto. */
    foto: text(),
    /** Produtos: porção, medida caseira e lupa da tabela nutricional; nulo = ainda não configurada. */
    tabelaNutricional: jsonb("tabela_nutricional").$type<ConfigTabela>(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("fichas_negocio_idx").on(t.negocioId, t.tipo)],
);

export const TIPOS_ITEM_FICHA = [
  "ingrediente",
  "embalagem",
  "receita",
  "produto",
  "mao_obra",
  "equipamento",
] as const;

/**
 * Composição de uma ficha. Só uma referência é preenchida, conforme o tipo:
 * ingrediente/embalagem -> insumo (quantidade na unidade do insumo);
 * receita/produto -> ficha (quantidade em gramas, ou em unidades com `em_unidades`:
 *   1 unidade = peso total ÷ rendimento da ficha vinculada);
 * mao_obra -> funcionário e equipamento -> equipamento (quantidade em minutos).
 * Excluir o item referenciado remove a linha da composição (cascade).
 */
export const fichaItens = pgTable(
  "ficha_itens",
  {
    id: uuid().primaryKey().defaultRandom(),
    fichaId: uuid("ficha_id")
      .notNull()
      .references(() => fichas.id, { onDelete: "cascade" }),
    tipo: text({ enum: TIPOS_ITEM_FICHA }).notNull(),
    insumoId: uuid("insumo_id").references(() => insumos.id, {
      onDelete: "cascade",
    }),
    fichaRefId: uuid("ficha_ref_id").references(() => fichas.id, {
      onDelete: "cascade",
    }),
    funcionarioId: uuid("funcionario_id").references(() => funcionarios.id, {
      onDelete: "cascade",
    }),
    equipamentoId: uuid("equipamento_id").references(() => equipamentos.id, {
      onDelete: "cascade",
    }),
    quantidade: numeric({ precision: 12, scale: 3, mode: "number" }).notNull(),
    emUnidades: boolean("em_unidades").notNull().default(false),
    ordem: integer().notNull().default(0),
  },
  (t) => [
    index("ficha_itens_ficha_idx").on(t.fichaId),
    index("ficha_itens_ref_idx").on(t.fichaRefId),
  ],
);

// ---------------------------------------------------------------- Financeiro

export const TIPOS_CONTA = [
  "corrente",
  "poupanca",
  "carteira_digital",
  "pagamento",
  "outro",
] as const;
export const CORES_CONTA = [
  "grafite",
  "azul",
  "roxo",
  "verde",
  "bronze",
  "vinho",
  "petroleo",
  "indigo",
] as const;

/** Financeiro > Contas: contas bancárias e carteiras do negócio. */
export const contasBancarias = pgTable(
  "contas_bancarias",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    tipo: text({ enum: TIPOS_CONTA }).notNull(),
    /** Pode ser negativo (conta no vermelho). */
    saldoInicial: numeric("saldo_inicial", {
      precision: 14,
      scale: 2,
      mode: "number",
    })
      .notNull()
      .default(0),
    /** Só lançamentos a partir desta data entram no saldo. */
    dataSaldoInicial: date("data_saldo_inicial", { mode: "string" }).notNull(),
    padrao: boolean().notNull().default(false),
    cor: text({ enum: CORES_CONTA }).notNull().default("grafite"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("contas_bancarias_negocio_idx").on(t.negocioId),
    // No máximo uma conta padrão por negócio.
    uniqueIndex("contas_bancarias_padrao_unica")
      .on(t.negocioId)
      .where(sql`${t.padrao}`),
  ],
);

export const GRUPOS_FINANCEIROS = [
  "recebimentos",
  "operacionais",
  "variaveis",
  "pessoas",
  "impostos",
  "aquisicoes",
] as const;

/**
 * Financeiro > Categorias: principais (com `chave` do catálogo, sem pai) e subcategorias
 * (com `paiId`, nome livre). Ver `modulo-financeiro/contas/catalogo-categorias.ts`.
 */
export const categoriasFinanceiras = pgTable(
  "categorias_financeiras",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    grupo: text({ enum: GRUPOS_FINANCEIROS }).notNull(),
    nome: text().notNull(),
    /** Chave do catálogo (só nas principais). */
    chave: text(),
    paiId: uuid("pai_id").references(
      (): AnyPgColumn => categoriasFinanceiras.id,
      { onDelete: "cascade" },
    ),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("categorias_financeiras_negocio_idx").on(t.negocioId),
    uniqueIndex("categorias_financeiras_chave_unica")
      .on(t.negocioId, t.chave)
      .where(sql`${t.chave} is not null`),
    uniqueIndex("categorias_financeiras_sub_unica")
      .on(t.paiId, sql`lower(${t.nome})`)
      .where(sql`${t.paiId} is not null`),
  ],
);

/** Financeiro > Fornecedores (e clientes) do negócio. */
export const fornecedores = pgTable(
  "fornecedores",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    /** Só dígitos. */
    telefone: text(),
    /** CPF ou CNPJ, sem máscara (o CNPJ pode ter letras). */
    documento: text(),
    email: text(),
    observacoes: text(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("fornecedores_negocio_idx").on(t.negocioId)],
);

export const FORMAS_PAGAMENTO = [
  "dinheiro",
  "pix",
  "boleto",
  "credito",
  "debito",
  "transferencia",
  "cheque",
  "outro",
] as const;

/** Financeiro > Gastos e recebimentos: cada entrada ou saída de dinheiro. */
export const lancamentos = pgTable(
  "lancamentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    /** Conta com lançamentos não pode ser excluída (sem cascade). */
    contaId: uuid("conta_id")
      .notNull()
      .references(() => contasBancarias.id),
    grupo: text({ enum: GRUPOS_FINANCEIROS }).notNull(),
    /** Subcategoria (a principal é a "pai" dela). Categoria com lançamentos não pode ser excluída. */
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categoriasFinanceiras.id),
    data: date({ mode: "string" }).notNull(),
    /** Sempre positivo; recebimentos entram, os outros grupos saem. */
    valor: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
    descricao: text(),
    fornecedorId: uuid("fornecedor_id").references(() => fornecedores.id, {
      onDelete: "set null",
    }),
    /** Nome digitado quando não é um fornecedor cadastrado. */
    pessoaNome: text("pessoa_nome"),
    formaPagamento: text("forma_pagamento", { enum: FORMAS_PAGAMENTO }),
    /** Pago (gasto) ou recebido (recebimento). */
    pago: boolean().notNull().default(false),
    /** Série de parcelas ou de recorrência (mesmo id em todos). */
    serieId: uuid("serie_id"),
    serieTipo: text("serie_tipo", { enum: ["parcela", "recorrente"] }),
    serieNumero: integer("serie_numero"),
    serieTotal: integer("serie_total"),
    /** Chave de acesso (44 dígitos) do cupom fiscal escaneado; impede lançar o mesmo cupom duas vezes. */
    nfceChave: text("nfce_chave"),
    /** Pagamento em 2 formas: as duas partes têm o mesmo id (cada uma com a sua forma e conta). */
    divisaoId: uuid("divisao_id"),
    /** Recebimento gerado por uma encomenda (some junto com ela). */
    encomendaId: uuid("encomenda_id").references((): AnyPgColumn => encomendas.id, { onDelete: "cascade" }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("lancamentos_negocio_data_idx").on(t.negocioId, t.data),
    index("lancamentos_conta_idx").on(t.contaId),
    index("lancamentos_categoria_idx").on(t.categoriaId),
    index("lancamentos_serie_idx").on(t.serieId),
    index("lancamentos_encomenda_idx").on(t.encomendaId),
    index("lancamentos_divisao_idx").on(t.divisaoId),
    uniqueIndex("lancamentos_nfce_unico")
      .on(t.negocioId, t.nfceChave)
      .where(sql`${t.nfceChave} is not null`),
  ],
);

// ---------------------------------------------------------------- SuperAdmin

/**
 * Pagamentos de assinatura. Por enquanto registrados à mão pelo SuperAdmin
 * (o cliente manda o comprovante do Pix pelo WhatsApp); depois, pelo webhook.
 */
export const pagamentos = pgTable(
  "pagamentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    plano: text({ enum: PLANOS }).notNull(),
    valor: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
    /** Meses liberados por este pagamento. */
    meses: integer().notNull().default(1),
    /** Data em que o cliente pagou. */
    pagoEm: date("pago_em", { mode: "string" }).notNull(),
    /** Vencimento do acesso depois deste pagamento. */
    acessoAte: timestamp("acesso_ate", { withTimezone: true }).notNull(),
    origem: text({ enum: ["manual", "pix"] }).notNull().default("manual"),
    observacao: text(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("pagamentos_negocio_idx").on(t.negocioId),
    index("pagamentos_pago_em_idx").on(t.pagoEm),
  ],
);

/** Configurações do sistema editadas pelo SuperAdmin (uma linha, id "sistema"). */
export const configuracoes = pgTable("configuracoes", {
  id: text().primaryKey().default("sistema"),
  /** Chave Pix mostrada na Assinatura. */
  pixChave: text("pix_chave"),
  pixTipo: text("pix_tipo", {
    enum: ["cpf", "cnpj", "email", "telefone", "aleatoria"],
  }),
  /** Nome de quem recebe (aparece no app do banco ao pagar). */
  pixRecebedor: text("pix_recebedor"),
  /** WhatsApp para o envio do comprovante (só dígitos, com DDI). */
  whatsapp: text(),
  /** Textos da página inicial editados pelo SuperAdmin (`ConteudoLanding`); nulo = padrão. */
  landing: jsonb(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Item de uma simulação de promoção (combo). */
export type ItemSimulacao =
  | { tipo: "produto"; fichaId: string; quantidade: number }
  | { tipo: "industrializado"; nome: string; custo: number; quantidade: number };

/**
 * Simulações de promoção (Precificar > Simulador). Os custos dos produtos não
 * ficam gravados: são recalculados das fichas ao abrir.
 */
export const simulacoes = pgTable(
  "simulacoes",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    itens: jsonb().$type<ItemSimulacao[]>().notNull(),
    preco: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
    /** Taxas usadas nesta simulação (0 a 1), quando diferentes das do negócio. */
    imposto: numeric({ precision: 6, scale: 4, mode: "number" }),
    taxaCredito: numeric("taxa_credito", { precision: 6, scale: 4, mode: "number" }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("simulacoes_negocio_idx").on(t.negocioId)],
);

// ------------------------------------------------------------------ Estoque

/** Locais de armazenamento (prateleira, freezer, geladeira...). */
export const posicoesEstoque = pgTable(
  "posicoes_estoque",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("posicoes_estoque_nome_unico").on(
      t.negocioId,
      sql`lower(${t.nome})`,
    ),
  ],
);

export const MODOS_MINIMO = ["manual", "automatico"] as const;

/**
 * Item com cadastro no estoque: um insumo **ou** uma ficha (preparação/produto), um por item.
 * Saldo = soma dos lotes. Preparações contam em unidades (rendimento da ficha).
 */
export const estoqueItens = pgTable(
  "estoque_itens",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    insumoId: uuid("insumo_id").references(() => insumos.id, {
      onDelete: "cascade",
    }),
    fichaId: uuid("ficha_id").references(() => fichas.id, {
      onDelete: "cascade",
    }),
    /** Posição padrão das entradas. */
    posicaoId: uuid("posicao_id").references(() => posicoesEstoque.id, {
      onDelete: "set null",
    }),
    /** Manual: valores abaixo; automático: calculado pelo consumo dos últimos 30 dias. */
    minimoModo: text("minimo_modo", { enum: MODOS_MINIMO })
      .notNull()
      .default("manual"),
    /** Nível crítico, na unidade do insumo. */
    estoqueMinimo: numeric("estoque_minimo", {
      precision: 14,
      scale: 3,
      mode: "number",
    }),
    /** Quando repor, na unidade do insumo. */
    pontoPedido: numeric("ponto_pedido", {
      precision: 14,
      scale: 3,
      mode: "number",
    }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("estoque_itens_insumo_unico").on(t.insumoId),
    uniqueIndex("estoque_itens_ficha_unico").on(t.fichaId),
    index("estoque_itens_negocio_idx").on(t.negocioId),
    check(
      "estoque_itens_um_alvo",
      sql`num_nonnulls(${t.insumoId}, ${t.fichaId}) = 1`,
    ),
  ],
);

/** Lote em estoque: cada entrada cria um; baixas e transferências mexem no saldo. */
export const estoqueLotes = pgTable(
  "estoque_lotes",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => estoqueItens.id, { onDelete: "cascade" }),
    posicaoId: uuid("posicao_id").references(() => posicoesEstoque.id, {
      onDelete: "set null",
    }),
    /** Código do lote (opcional). */
    lote: text(),
    validade: date({ mode: "string" }),
    /** Saldo atual do lote, na unidade do insumo. */
    quantidade: numeric({ precision: 14, scale: 3, mode: "number" }).notNull(),
    /** Custo por unidade do insumo (g, ml, un.), até 6 casas. */
    custoUnitario: numeric("custo_unitario", {
      precision: 16,
      scale: 6,
      mode: "number",
    }).notNull(),
    /** Data da entrada (ordem do FIFO). */
    entradaEm: date("entrada_em", { mode: "string" }).notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("estoque_lotes_item_idx").on(t.itemId)],
);

export const TIPOS_MOVIMENTO = [
  "compra",
  "ajuste_entrada",
  "uso",
  "perda",
  "vencimento",
  "ajuste_saida",
  "transferencia",
  /** Entrada de uma preparação produzida. */
  "producao",
  /** Insumo baixado automaticamente por uma produção. */
  "consumo_producao",
] as const;

/** Histórico de entradas, baixas e transferências. */
export const estoqueMovimentos = pgTable(
  "estoque_movimentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => estoqueItens.id, { onDelete: "cascade" }),
    loteId: uuid("lote_id").references(() => estoqueLotes.id, {
      onDelete: "set null",
    }),
    tipo: text({ enum: TIPOS_MOVIMENTO }).notNull(),
    /** Sempre positiva; o tipo diz se entrou ou saiu. */
    quantidade: numeric({ precision: 14, scale: 3, mode: "number" }).notNull(),
    custoUnitario: numeric("custo_unitario", {
      precision: 16,
      scale: 6,
      mode: "number",
    }).notNull(),
    data: date({ mode: "string" }).notNull(),
    posicaoOrigemId: uuid("posicao_origem_id").references(
      () => posicoesEstoque.id,
      { onDelete: "set null" },
    ),
    posicaoDestinoId: uuid("posicao_destino_id").references(
      () => posicoesEstoque.id,
      { onDelete: "set null" },
    ),
    /** Funcionários responsáveis (ids). */
    responsaveis: jsonb().$type<string[]>().notNull().default([]),
    observacao: text(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("estoque_movimentos_item_idx").on(t.itemId),
    index("estoque_movimentos_negocio_data_idx").on(t.negocioId, t.data),
  ],
);

/**
 * Lista de compras em andamento (uma por negócio). A sugestão (o que está abaixo do ponto
 * de pedido) é calculada na hora; aqui ficam só as escolhas do cliente:
 * - linha com `insumo_id`: marcado como comprado, quantidade ajustada (em embalagens),
 *   tirado da lista (`removido`) ou incluído sem precisar (`incluido`);
 * - linha só com `nome`: item avulso, fora do estoque (ex.: papel toalha).
 * Concluir as compras registra as entradas no estoque e apaga as linhas concluídas.
 */
export const listaComprasItens = pgTable(
  "lista_compras_itens",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    insumoId: uuid("insumo_id").references(() => insumos.id, { onDelete: "cascade" }),
    /** Item avulso: nome e quantidade livre ("2 rolos"). */
    nome: text(),
    detalhe: text(),
    /** Insumo: quantidade de embalagens escolhida (nulo = a sugerida). */
    embalagens: numeric({ precision: 12, scale: 3, mode: "number" }),
    comprado: boolean().notNull().default(false),
    removido: boolean().notNull().default(false),
    incluido: boolean().notNull().default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lista_compras_negocio_idx").on(t.negocioId),
    uniqueIndex("lista_compras_insumo_unico")
      .on(t.negocioId, t.insumoId)
      .where(sql`${t.insumoId} is not null`),
    check("lista_compras_item_ou_nome", sql`${t.insumoId} is not null or ${t.nome} is not null`),
  ],
);

export const CONSERVACOES = ["ambiente", "resfriado", "congelado"] as const;

/**
 * Estoque > Etiquetas: produtos com prazo de validade por conservação (em horas).
 * Vem de uma ficha do Precificar (`ficha_id`, o nome acompanha a ficha) ou é avulso (`nome`).
 */
export const etiquetasProdutos = pgTable(
  "etiquetas_produtos",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    fichaId: uuid("ficha_id").references(() => fichas.id, { onDelete: "cascade" }),
    nome: text(),
    conservacao: text({ enum: CONSERVACOES }).notNull().default("resfriado"),
    prazoAmbienteH: integer("prazo_ambiente_h"),
    prazoResfriadoH: integer("prazo_resfriado_h"),
    prazoCongeladoH: integer("prazo_congelado_h"),
    instrucao: text(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("etiquetas_produtos_negocio_idx").on(t.negocioId),
    uniqueIndex("etiquetas_produtos_ficha_unica")
      .on(t.negocioId, t.fichaId)
      .where(sql`${t.fichaId} is not null`),
    check("etiquetas_produtos_ficha_ou_nome", sql`${t.fichaId} is not null or ${t.nome} is not null`),
  ],
);

/** Etiquetas impressas (histórico e destino do QR de rastreio). Os dados ficam como saíram. */
export const etiquetasEmitidas = pgTable(
  "etiquetas_emitidas",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    produtoId: uuid("produto_id").references(() => etiquetasProdutos.id, { onDelete: "set null" }),
    fichaId: uuid("ficha_id").references(() => fichas.id, { onDelete: "set null" }),
    nome: text().notNull(),
    conservacao: text({ enum: CONSERVACOES }).notNull(),
    manipuladoEm: timestamp("manipulado_em", { withTimezone: true }).notNull(),
    validadeEm: timestamp("validade_em", { withTimezone: true }).notNull(),
    responsavel: text().notNull(),
    lote: text(),
    quantidade: text(),
    instrucao: text(),
    copias: integer().notNull().default(1),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("etiquetas_emitidas_negocio_idx").on(t.negocioId, t.criadoEm)],
);

// ---------------------------------------------------------------- Encomendas

/** Data importante do cliente (aniversário etc.): dia e mês, ano opcional. */
export type DataImportante = { descricao: string; dia: number; mes: number; ano?: number | null };
/** Endereço do cliente em partes (CEP buscado; número e complemento digitados). */
export type EnderecoPartes = {
  cep: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
  complemento: string;
  /** Coordenadas achadas pelo endereço (para a taxa por distância). */
  lat?: number | null;
  lon?: number | null;
};

/** Taxa de entrega: manual, fixa, pelo bairro ou pela distância (faixas em km, em linha reta). */
export type ConfigEntregas = {
  modo: "manual" | "fixa" | "bairro" | "distancia";
  taxaFixa: number;
  /** De onde saem as entregas (rota e distância). */
  origem: EnderecoPartes | null;
  faixas: { ateKm: number; taxa: number }[];
};

export const MODOS_ENTREGADOR = ["fixo", "bairro", "diaria"] as const;

export const ENTREGAS = ["retirada", "entrega"] as const;
export const PRODUCAO_ENCOMENDA = ["aguardando", "em_producao", "pronto"] as const;

/** Clientes das encomendas (quem compra do negócio). */
export const clientes = pgTable(
  "clientes",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    /** Só dígitos (com DDD). */
    whatsapp: text(),
    /** Texto montado das partes (é o que vai para a encomenda). */
    endereco: text(),
    enderecoPartes: jsonb("endereco_partes").$type<EnderecoPartes>(),
    datas: jsonb().$type<DataImportante[]>().notNull().default([]),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("clientes_negocio_idx").on(t.negocioId)],
);

/** Encomendas (pedidos) dos clientes. O total fica gravado para os relatórios. */
export const encomendas = pgTable(
  "encomendas",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    /** Número sequencial do negócio (#1, #2...). */
    numero: integer().notNull(),
    clienteId: uuid("cliente_id").references(() => clientes.id, { onDelete: "set null" }),
    /** Nome do cliente no momento do pedido (fica se o cliente for excluído). */
    clienteNome: text("cliente_nome"),
    dataPedido: date("data_pedido", { mode: "string" }).notNull(),
    dataEntrega: date("data_entrega", { mode: "string" }).notNull(),
    /** "HH:MM". */
    horaEntrega: text("hora_entrega"),
    tipoEntrega: text("tipo_entrega", { enum: ENTREGAS }),
    endereco: text(),
    producao: text({ enum: PRODUCAO_ENCOMENDA }).notNull().default("aguardando"),
    taxaEntrega: numeric("taxa_entrega", { precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    desconto: numeric({ precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    descontoTipo: text("desconto_tipo", { enum: ["valor", "percentual"] }).notNull().default("valor"),
    valorRecebido: numeric("valor_recebido", { precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    /** Forma do último recebimento (vai para o Financeiro). */
    formaPagamento: text("forma_pagamento", { enum: FORMAS_PAGAMENTO }),
    total: numeric({ precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    obsCliente: text("obs_cliente"),
    obsInterna: text("obs_interna"),
    entregueEm: timestamp("entregue_em", { withTimezone: true }),
    canceladaEm: timestamp("cancelada_em", { withTimezone: true }),
    /** Entregas: quem leva, bairro (taxa e pagamento) e o acerto que pagou o entregador. */
    entregadorId: uuid("entregador_id").references((): AnyPgColumn => entregadores.id, { onDelete: "set null" }),
    bairroId: uuid("bairro_id").references((): AnyPgColumn => bairrosEntrega.id, { onDelete: "set null" }),
    acertoId: uuid("acerto_id").references((): AnyPgColumn => acertosEntregador.id, { onDelete: "set null" }),
    /** Comprovante de entrega. */
    recebidoPor: text("recebido_por"),
    comprovanteFoto: text("comprovante_foto"),
    comprovanteObs: text("comprovante_obs"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("encomendas_numero_unico").on(t.negocioId, t.numero),
    index("encomendas_entregador_idx").on(t.entregadorId),
    index("encomendas_negocio_entrega_idx").on(t.negocioId, t.dataEntrega),
    index("encomendas_cliente_idx").on(t.clienteId),
  ],
);

/** Itens da encomenda: produto do Precificar (ficha) ou item livre. */
export const encomendaItens = pgTable(
  "encomenda_itens",
  {
    id: uuid().primaryKey().defaultRandom(),
    encomendaId: uuid("encomenda_id")
      .notNull()
      .references(() => encomendas.id, { onDelete: "cascade" }),
    fichaId: uuid("ficha_id").references(() => fichas.id, { onDelete: "set null" }),
    nome: text().notNull(),
    quantidade: numeric({ precision: 12, scale: 3, mode: "number" }).notNull(),
    precoUnitario: numeric("preco_unitario", { precision: 12, scale: 2, mode: "number" }).notNull(),
    ordem: integer().notNull().default(0),
  },
  (t) => [index("encomenda_itens_encomenda_idx").on(t.encomendaId)],
);

/** Linha do tempo da encomenda (criação, produção, pagamento, entrega...). */
export const encomendaEventos = pgTable(
  "encomenda_eventos",
  {
    id: uuid().primaryKey().defaultRandom(),
    encomendaId: uuid("encomenda_id")
      .notNull()
      .references(() => encomendas.id, { onDelete: "cascade" }),
    tipo: text().notNull(),
    descricao: text().notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("encomenda_eventos_encomenda_idx").on(t.encomendaId, t.criadoEm)],
);

/** Entregadores: como são pagos (valor fixo, por bairro ou diária + valor por entrega). */
export const entregadores = pgTable(
  "entregadores",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    /** Só dígitos. */
    telefone: text(),
    modo: text({ enum: MODOS_ENTREGADOR }).notNull().default("fixo"),
    /** Valor por entrega (no modo bairro, o padrão para bairro sem valor). */
    valorEntrega: numeric("valor_entrega", { precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    diaria: numeric({ precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    observacao: text(),
    ativo: boolean().notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("entregadores_negocio_idx").on(t.negocioId)],
);

/** Bairros atendidos: taxa cobrada do cliente e quanto o entregador recebe. */
export const bairrosEntrega = pgTable(
  "bairros_entrega",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    nome: text().notNull(),
    taxa: numeric({ precision: 12, scale: 2, mode: "number" }).notNull().default(0),
    /** Pago ao entregador (modo por bairro); nulo = o valor padrão dele. */
    pagamento: numeric({ precision: 12, scale: 2, mode: "number" }),
  },
  (t) => [uniqueIndex("bairros_entrega_nome_unico").on(t.negocioId, sql`lower(${t.nome})`)],
);

/** Acerto com o entregador: paga as entregas e diárias pendentes de um período. */
export const acertosEntregador = pgTable(
  "acertos_entregador",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    entregadorId: uuid("entregador_id")
      .notNull()
      .references(() => entregadores.id, { onDelete: "cascade" }),
    inicio: date({ mode: "string" }).notNull(),
    fim: date({ mode: "string" }).notNull(),
    entregas: integer().notNull(),
    diarias: integer().notNull().default(0),
    valor: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("acertos_entregador_idx").on(t.negocioId, t.entregadorId)],
);

/** Entregas feitas fora das encomendas (iFood, WhatsApp...), só para o acerto. */
export const entregasAvulsas = pgTable(
  "entregas_avulsas",
  {
    id: uuid().primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    data: date({ mode: "string" }).notNull(),
    canal: text(),
    entregadorId: uuid("entregador_id")
      .notNull()
      .references(() => entregadores.id, { onDelete: "cascade" }),
    quantidade: integer().notNull(),
    /** Total a pagar ao entregador. */
    valor: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    /** Lançadas por bairro: quantas em cada um. */
    porBairro: jsonb("por_bairro").$type<{ nome: string; quantidade: number; valor: number }[]>(),
    acertoId: uuid("acerto_id").references(() => acertosEntregador.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("entregas_avulsas_negocio_idx").on(t.negocioId, t.data)],
);
