-- CreateTable: configuração do e-mail de envio da instalação (somente SMTP).
CREATE TABLE "email_configs" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "smtp_host" TEXT,
    "smtp_port" INTEGER NOT NULL DEFAULT 587,
    "smtp_secure" BOOLEAN NOT NULL DEFAULT false,
    "smtp_user" TEXT,
    "smtp_pass_enc" TEXT,
    "smtp_from" TEXT,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_configs_igreja_id_key" ON "email_configs"("igreja_id");

-- AddForeignKey
ALTER TABLE "email_configs" ADD CONSTRAINT "email_configs_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
