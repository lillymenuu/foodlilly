ALTER TABLE "fichas" ADD COLUMN "embalagem_no_preco" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "fichas" ADD COLUMN "embalagem_cobranca" text DEFAULT 'margem' NOT NULL;--> statement-breakpoint
ALTER TABLE "fichas" ADD COLUMN "margem_embalagem" numeric(5, 2) DEFAULT 0 NOT NULL;