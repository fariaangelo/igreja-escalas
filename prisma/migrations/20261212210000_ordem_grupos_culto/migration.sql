-- Ordem de apresentação dos grupos de louvor em cada culto.
ALTER TABLE "evento_grupos" ADD COLUMN "ordem" INTEGER NOT NULL DEFAULT 0;

WITH numerados AS (
    SELECT
        "evento_id",
        "grupo_id",
        ROW_NUMBER() OVER (PARTITION BY "evento_id" ORDER BY "grupo_id") - 1 AS pos
    FROM "evento_grupos"
)
UPDATE "evento_grupos" AS eg
SET "ordem" = numerados.pos
FROM numerados
WHERE eg."evento_id" = numerados."evento_id"
  AND eg."grupo_id" = numerados."grupo_id";
