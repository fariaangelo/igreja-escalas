-- Vocal pertence a um grupo de louvor neste culto; instrumentos (levitas) são do culto todo.
ALTER TABLE "escalas" ADD COLUMN "grupo_id" TEXT;

ALTER TABLE "escalas" ADD CONSTRAINT "escalas_grupo_id_fkey"
    FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "escalas_evento_id_grupo_id_idx" ON "escalas"("evento_id", "grupo_id");
