CREATE TABLE "estoque_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"insumo_id" uuid NOT NULL,
	"posicao_id" uuid,
	"minimo_modo" text DEFAULT 'manual' NOT NULL,
	"estoque_minimo" numeric(14, 3),
	"ponto_pedido" numeric(14, 3),
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estoque_lotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"posicao_id" uuid,
	"lote" text,
	"validade" date,
	"quantidade" numeric(14, 3) NOT NULL,
	"custo_unitario" numeric(16, 6) NOT NULL,
	"entrada_em" date NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estoque_movimentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"lote_id" uuid,
	"tipo" text NOT NULL,
	"quantidade" numeric(14, 3) NOT NULL,
	"custo_unitario" numeric(16, 6) NOT NULL,
	"data" date NOT NULL,
	"posicao_origem_id" uuid,
	"posicao_destino_id" uuid,
	"responsaveis" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posicoes_estoque" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "estoque_itens" ADD CONSTRAINT "estoque_itens_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_itens" ADD CONSTRAINT "estoque_itens_insumo_id_insumos_id_fk" FOREIGN KEY ("insumo_id") REFERENCES "public"."insumos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_itens" ADD CONSTRAINT "estoque_itens_posicao_id_posicoes_estoque_id_fk" FOREIGN KEY ("posicao_id") REFERENCES "public"."posicoes_estoque"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_lotes" ADD CONSTRAINT "estoque_lotes_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_lotes" ADD CONSTRAINT "estoque_lotes_item_id_estoque_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."estoque_itens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_lotes" ADD CONSTRAINT "estoque_lotes_posicao_id_posicoes_estoque_id_fk" FOREIGN KEY ("posicao_id") REFERENCES "public"."posicoes_estoque"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_movimentos" ADD CONSTRAINT "estoque_movimentos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_movimentos" ADD CONSTRAINT "estoque_movimentos_item_id_estoque_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."estoque_itens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_movimentos" ADD CONSTRAINT "estoque_movimentos_lote_id_estoque_lotes_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."estoque_lotes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_movimentos" ADD CONSTRAINT "estoque_movimentos_posicao_origem_id_posicoes_estoque_id_fk" FOREIGN KEY ("posicao_origem_id") REFERENCES "public"."posicoes_estoque"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoque_movimentos" ADD CONSTRAINT "estoque_movimentos_posicao_destino_id_posicoes_estoque_id_fk" FOREIGN KEY ("posicao_destino_id") REFERENCES "public"."posicoes_estoque"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posicoes_estoque" ADD CONSTRAINT "posicoes_estoque_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "estoque_itens_insumo_unico" ON "estoque_itens" USING btree ("insumo_id");--> statement-breakpoint
CREATE INDEX "estoque_itens_negocio_idx" ON "estoque_itens" USING btree ("negocio_id");--> statement-breakpoint
CREATE INDEX "estoque_lotes_item_idx" ON "estoque_lotes" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "estoque_movimentos_item_idx" ON "estoque_movimentos" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "estoque_movimentos_negocio_data_idx" ON "estoque_movimentos" USING btree ("negocio_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "posicoes_estoque_nome_unico" ON "posicoes_estoque" USING btree ("negocio_id",lower("nome"));