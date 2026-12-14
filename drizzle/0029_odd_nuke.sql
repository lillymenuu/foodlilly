ALTER TABLE "encomendas" ADD COLUMN "forma_pagamento" text;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD COLUMN "encomenda_id" uuid;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_encomenda_id_encomendas_id_fk" FOREIGN KEY ("encomenda_id") REFERENCES "public"."encomendas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lancamentos_encomenda_idx" ON "lancamentos" USING btree ("encomenda_id");