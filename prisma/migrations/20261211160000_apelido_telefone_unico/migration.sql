-- AlterTable: apelido para login alternativo (e-mail continua sendo o login principal).
ALTER TABLE "usuarios" ADD COLUMN "apelido" TEXT;

-- CreateIndex: um apelido/telefone por igreja (NULLs não colidem no PostgreSQL).
CREATE UNIQUE INDEX "usuarios_igreja_id_apelido_key" ON "usuarios"("igreja_id", "apelido");
CREATE UNIQUE INDEX "usuarios_igreja_id_telefone_key" ON "usuarios"("igreja_id", "telefone");
