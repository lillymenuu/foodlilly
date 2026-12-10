ALTER TABLE "estoque_itens" ALTER COLUMN "insumo_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "estoque_itens" ADD COLUMN "ficha_id" uuid;--> statement-breakpoint
ALTER TABLE "estoque_movimentos" ADD COLUMN "observacao" text;--> statement-breakpoint
ALTER TABLE "estoque_itens" ADD CONSTRAINT "estoque_itens_ficha_id_fichas_id_fk" FOREIGN KEY ("ficha_id") REFERENCES "public"."fichas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "estoque_itens_ficha_unico" ON "estoque_itens" USING btree ("ficha_id");--> statement-breakpoint
ALTER TABLE "estoque_itens" ADD CONSTRAINT "estoque_itens_um_alvo" CHECK (num_nonnulls("estoque_itens"."insumo_id", "estoque_itens"."ficha_id") = 1);