CREATE TABLE "simulacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"itens" jsonb NOT NULL,
	"preco" numeric(10, 2) NOT NULL,
	"imposto" numeric(6, 4),
	"taxa_credito" numeric(6, 4),
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "simulacoes" ADD CONSTRAINT "simulacoes_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "simulacoes_negocio_idx" ON "simulacoes" USING btree ("negocio_id");