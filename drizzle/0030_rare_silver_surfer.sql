ALTER TABLE "lancamentos" ADD COLUMN "divisao_id" uuid;--> statement-breakpoint
CREATE INDEX "lancamentos_divisao_idx" ON "lancamentos" USING btree ("divisao_id");--> statement-breakpoint
-- Liga os pagamentos em 2 formas já gravados: as 2 linhas gravadas juntas (mesmo instante, mesma categoria e descrição, sem série nem encomenda).
UPDATE "lancamentos" l SET "divisao_id" = g.divisao
FROM (
  SELECT "negocio_id", "criado_em", "categoria_id", coalesce("descricao", '') AS descricao,
    md5("negocio_id"::text || "criado_em"::text || "categoria_id"::text || coalesce("descricao", ''))::uuid AS divisao
  FROM "lancamentos"
  WHERE "serie_id" IS NULL AND "encomenda_id" IS NULL
  GROUP BY "negocio_id", "criado_em", "categoria_id", coalesce("descricao", '')
  HAVING count(*) = 2 AND count(DISTINCT "forma_pagamento") = 2
) g
WHERE l."negocio_id" = g."negocio_id" AND l."criado_em" = g."criado_em" AND l."categoria_id" = g."categoria_id"
  AND coalesce(l."descricao", '') = g.descricao AND l."serie_id" IS NULL AND l."encomenda_id" IS NULL;
