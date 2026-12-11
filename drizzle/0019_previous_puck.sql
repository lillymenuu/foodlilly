CREATE TABLE "lista_compras_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"insumo_id" uuid,
	"nome" text,
	"detalhe" text,
	"embalagens" numeric(12, 3),
	"comprado" boolean DEFAULT false NOT NULL,
	"removido" boolean DEFAULT false NOT NULL,
	"incluido" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lista_compras_item_ou_nome" CHECK ("lista_compras_itens"."insumo_id" is not null or "lista_compras_itens"."nome" is not null)
);
--> statement-breakpoint
ALTER TABLE "lista_compras_itens" ADD CONSTRAINT "lista_compras_itens_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lista_compras_itens" ADD CONSTRAINT "lista_compras_itens_insumo_id_insumos_id_fk" FOREIGN KEY ("insumo_id") REFERENCES "public"."insumos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lista_compras_negocio_idx" ON "lista_compras_itens" USING btree ("negocio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lista_compras_insumo_unico" ON "lista_compras_itens" USING btree ("negocio_id","insumo_id") WHERE "lista_compras_itens"."insumo_id" is not null;