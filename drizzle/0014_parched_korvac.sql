CREATE TABLE "configuracoes" (
	"id" text PRIMARY KEY DEFAULT 'sistema' NOT NULL,
	"pix_chave" text,
	"pix_tipo" text,
	"pix_recebedor" text,
	"whatsapp" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pagamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"plano" text NOT NULL,
	"valor" numeric(10, 2) NOT NULL,
	"meses" integer DEFAULT 1 NOT NULL,
	"pago_em" date NOT NULL,
	"acesso_ate" timestamp with time zone NOT NULL,
	"origem" text DEFAULT 'manual' NOT NULL,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "bloqueado" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pagamentos_negocio_idx" ON "pagamentos" USING btree ("negocio_id");--> statement-breakpoint
CREATE INDEX "pagamentos_pago_em_idx" ON "pagamentos" USING btree ("pago_em");