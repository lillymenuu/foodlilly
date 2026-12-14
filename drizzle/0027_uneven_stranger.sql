CREATE TABLE "acertos_entregador" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"entregador_id" uuid NOT NULL,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"entregas" integer NOT NULL,
	"diarias" integer DEFAULT 0 NOT NULL,
	"valor" numeric(12, 2) NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bairros_entrega" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"taxa" numeric(12, 2) DEFAULT 0 NOT NULL,
	"pagamento" numeric(12, 2)
);
--> statement-breakpoint
CREATE TABLE "entregadores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"telefone" text,
	"modo" text DEFAULT 'fixo' NOT NULL,
	"valor_entrega" numeric(12, 2) DEFAULT 0 NOT NULL,
	"diaria" numeric(12, 2) DEFAULT 0 NOT NULL,
	"observacao" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entregas_avulsas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"data" date NOT NULL,
	"canal" text,
	"entregador_id" uuid NOT NULL,
	"quantidade" integer NOT NULL,
	"valor" numeric(12, 2) NOT NULL,
	"por_bairro" jsonb,
	"acerto_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "encomendas" ADD COLUMN "entregador_id" uuid;--> statement-breakpoint
ALTER TABLE "encomendas" ADD COLUMN "bairro_id" uuid;--> statement-breakpoint
ALTER TABLE "encomendas" ADD COLUMN "acerto_id" uuid;--> statement-breakpoint
ALTER TABLE "encomendas" ADD COLUMN "recebido_por" text;--> statement-breakpoint
ALTER TABLE "encomendas" ADD COLUMN "comprovante_foto" text;--> statement-breakpoint
ALTER TABLE "encomendas" ADD COLUMN "comprovante_obs" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "entregas_config" jsonb;--> statement-breakpoint
ALTER TABLE "acertos_entregador" ADD CONSTRAINT "acertos_entregador_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acertos_entregador" ADD CONSTRAINT "acertos_entregador_entregador_id_entregadores_id_fk" FOREIGN KEY ("entregador_id") REFERENCES "public"."entregadores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bairros_entrega" ADD CONSTRAINT "bairros_entrega_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregadores" ADD CONSTRAINT "entregadores_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas_avulsas" ADD CONSTRAINT "entregas_avulsas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas_avulsas" ADD CONSTRAINT "entregas_avulsas_entregador_id_entregadores_id_fk" FOREIGN KEY ("entregador_id") REFERENCES "public"."entregadores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas_avulsas" ADD CONSTRAINT "entregas_avulsas_acerto_id_acertos_entregador_id_fk" FOREIGN KEY ("acerto_id") REFERENCES "public"."acertos_entregador"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "acertos_entregador_idx" ON "acertos_entregador" USING btree ("negocio_id","entregador_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bairros_entrega_nome_unico" ON "bairros_entrega" USING btree ("negocio_id",lower("nome"));--> statement-breakpoint
CREATE INDEX "entregadores_negocio_idx" ON "entregadores" USING btree ("negocio_id");--> statement-breakpoint
CREATE INDEX "entregas_avulsas_negocio_idx" ON "entregas_avulsas" USING btree ("negocio_id","data");--> statement-breakpoint
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_entregador_id_entregadores_id_fk" FOREIGN KEY ("entregador_id") REFERENCES "public"."entregadores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_bairro_id_bairros_entrega_id_fk" FOREIGN KEY ("bairro_id") REFERENCES "public"."bairros_entrega"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_acerto_id_acertos_entregador_id_fk" FOREIGN KEY ("acerto_id") REFERENCES "public"."acertos_entregador"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "encomendas_entregador_idx" ON "encomendas" USING btree ("entregador_id");