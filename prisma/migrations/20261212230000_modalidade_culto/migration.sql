-- Modalidade do culto: presencial, online ou ambos (substitui o booleano remoto).
CREATE TYPE "ModalidadeCulto" AS ENUM ('PRESENCIAL', 'ONLINE', 'AMBOS');

ALTER TABLE "culto_modelos" ADD COLUMN "modalidade" "ModalidadeCulto" NOT NULL DEFAULT 'PRESENCIAL';
UPDATE "culto_modelos" SET "modalidade" = 'ONLINE' WHERE "remoto" = true;
ALTER TABLE "culto_modelos" DROP COLUMN "remoto";

ALTER TABLE "eventos" ADD COLUMN "modalidade" "ModalidadeCulto" NOT NULL DEFAULT 'PRESENCIAL';
UPDATE "eventos" SET "modalidade" = 'ONLINE' WHERE "remoto" = true;
ALTER TABLE "eventos" DROP COLUMN "remoto";
