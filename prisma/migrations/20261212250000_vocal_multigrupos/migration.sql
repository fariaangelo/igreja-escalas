-- Vocal pode participar de mais de um grupo no mesmo culto: a unicidade passa
-- a valer por grupo (instrumentos, com grupo_id nulo, seguem barrados no serviço).
DROP INDEX "escalas_evento_id_usuario_id_funcao_id_key";

CREATE UNIQUE INDEX "escalas_evento_id_usuario_id_funcao_id_grupo_id_key"
    ON "escalas"("evento_id", "usuario_id", "funcao_id", "grupo_id");
