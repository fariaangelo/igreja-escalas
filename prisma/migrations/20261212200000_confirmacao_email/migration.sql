-- Confirmação de conta: um token por e-mail, de uso único e com validade.
CREATE TABLE "verificacoes_email" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "usado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verificacoes_email_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "verificacoes_email_token_hash_key" ON "verificacoes_email"("token_hash");
CREATE INDEX "verificacoes_email_usuario_id_idx" ON "verificacoes_email"("usuario_id");

ALTER TABLE "verificacoes_email" ADD CONSTRAINT "verificacoes_email_usuario_id_fkey"
    FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Contas que já existiam antes da confirmação de e-mail continuam entrando normalmente.
-- A exigência vale só para cadastros feitos a partir desta versão.
UPDATE "usuarios" SET "email_verificado" = true WHERE "email_verificado" = false;
