-- Santa Ceia por modelo/culto, cancelamento da programação e data prevista.
-- A data prevista preserva a vaga do modelo quando um culto gerado é movido
-- (ex.: 25/12 -> 22/12): a geração não recria o culto na data original.
ALTER TABLE "culto_modelos" ADD COLUMN "santa_ceia" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "eventos" ADD COLUMN "santa_ceia" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "eventos" ADD COLUMN "cancelado" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "eventos" ADD COLUMN "data_prevista" DATE;

WITH base AS (
    SELECT
        e."id",
        ((e."data_hora" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo')::date AS dia_local,
        m."dia_semana" AS dia_semana_modelo
    FROM "eventos" e
    LEFT JOIN "culto_modelos" m ON m."id" = e."modelo_id"
)
UPDATE "eventos" AS e
SET "data_prevista" = CASE
    WHEN base.dia_semana_modelo IS NULL THEN base.dia_local
    ELSE base.dia_local - EXTRACT(DOW FROM base.dia_local)::int + base.dia_semana_modelo
END
FROM base
WHERE e."id" = base."id";

ALTER TABLE "eventos" ALTER COLUMN "data_prevista" SET NOT NULL;
