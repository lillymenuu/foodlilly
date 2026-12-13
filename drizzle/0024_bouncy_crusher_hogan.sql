CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"whatsapp" text,
	"instagram" text,
	"empresa" text,
	"telefone" text,
	"email" text,
	"endereco" text,
	"datas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sabores" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"restricoes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"entrega_preferida" text,
	"observacoes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encomenda_eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"encomenda_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"descricao" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encomenda_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"encomenda_id" uuid NOT NULL,
	"ficha_id" uuid,
	"nome" text NOT NULL,
	"quantidade" numeric(12, 3) NOT NULL,
	"preco_unitario" numeric(12, 2) NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encomendas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"cliente_id" uuid,
	"cliente_nome" text,
	"data_pedido" date NOT NULL,
	"data_entrega" date NOT NULL,
	"hora_entrega" text,
	"tipo_entrega" text,
	"endereco" text,
	"producao" text DEFAULT 'aguardando' NOT NULL,
	"taxa_entrega" numeric(12, 2) DEFAULT 0 NOT NULL,
	"desconto" numeric(12, 2) DEFAULT 0 NOT NULL,
	"desconto_tipo" text DEFAULT 'valor' NOT NULL,
	"valor_recebido" numeric(12, 2) DEFAULT 0 NOT NULL,
	"total" numeric(12, 2) DEFAULT 0 NOT NULL,
	"obs_cliente" text,
	"obs_interna" text,
	"entregue_em" timestamp with time zone,
	"cancelada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomenda_eventos" ADD CONSTRAINT "encomenda_eventos_encomenda_id_encomendas_id_fk" FOREIGN KEY ("encomenda_id") REFERENCES "public"."encomendas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomenda_itens" ADD CONSTRAINT "encomenda_itens_encomenda_id_encomendas_id_fk" FOREIGN KEY ("encomenda_id") REFERENCES "public"."encomendas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomenda_itens" ADD CONSTRAINT "encomenda_itens_ficha_id_fichas_id_fk" FOREIGN KEY ("ficha_id") REFERENCES "public"."fichas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_negocio_idx" ON "clientes" USING btree ("negocio_id");--> statement-breakpoint
CREATE INDEX "encomenda_eventos_encomenda_idx" ON "encomenda_eventos" USING btree ("encomenda_id","criado_em");--> statement-breakpoint
CREATE INDEX "encomenda_itens_encomenda_idx" ON "encomenda_itens" USING btree ("encomenda_id");--> statement-breakpoint
CREATE UNIQUE INDEX "encomendas_numero_unico" ON "encomendas" USING btree ("negocio_id","numero");--> statement-breakpoint
CREATE INDEX "encomendas_negocio_entrega_idx" ON "encomendas" USING btree ("negocio_id","data_entrega");--> statement-breakpoint
CREATE INDEX "encomendas_cliente_idx" ON "encomendas" USING btree ("cliente_id");