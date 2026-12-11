CREATE TABLE "etiquetas_emitidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"produto_id" uuid,
	"ficha_id" uuid,
	"nome" text NOT NULL,
	"conservacao" text NOT NULL,
	"manipulado_em" timestamp with time zone NOT NULL,
	"validade_em" timestamp with time zone NOT NULL,
	"responsavel" text NOT NULL,
	"lote" text,
	"quantidade" text,
	"instrucao" text,
	"copias" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "etiquetas_produtos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"ficha_id" uuid,
	"nome" text,
	"conservacao" text DEFAULT 'resfriado' NOT NULL,
	"prazo_ambiente_h" integer,
	"prazo_resfriado_h" integer,
	"prazo_congelado_h" integer,
	"instrucao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "etiquetas_produtos_ficha_ou_nome" CHECK ("etiquetas_produtos"."ficha_id" is not null or "etiquetas_produtos"."nome" is not null)
);
--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "etiquetas_config" jsonb;--> statement-breakpoint
ALTER TABLE "etiquetas_emitidas" ADD CONSTRAINT "etiquetas_emitidas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etiquetas_emitidas" ADD CONSTRAINT "etiquetas_emitidas_produto_id_etiquetas_produtos_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."etiquetas_produtos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etiquetas_emitidas" ADD CONSTRAINT "etiquetas_emitidas_ficha_id_fichas_id_fk" FOREIGN KEY ("ficha_id") REFERENCES "public"."fichas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etiquetas_produtos" ADD CONSTRAINT "etiquetas_produtos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etiquetas_produtos" ADD CONSTRAINT "etiquetas_produtos_ficha_id_fichas_id_fk" FOREIGN KEY ("ficha_id") REFERENCES "public"."fichas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "etiquetas_emitidas_negocio_idx" ON "etiquetas_emitidas" USING btree ("negocio_id","criado_em");--> statement-breakpoint
CREATE INDEX "etiquetas_produtos_negocio_idx" ON "etiquetas_produtos" USING btree ("negocio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "etiquetas_produtos_ficha_unica" ON "etiquetas_produtos" USING btree ("negocio_id","ficha_id") WHERE "etiquetas_produtos"."ficha_id" is not null;