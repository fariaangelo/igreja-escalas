-- Link único compartilhável (grupo): vários cadastros até expirar ou ser revogado.
CREATE TABLE "convites_abertos" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "revogado_em" TIMESTAMP(3),
    "usos" INTEGER NOT NULL DEFAULT 0,
    "criado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convites_abertos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "convites_abertos_token_hash_key" ON "convites_abertos"("token_hash");
CREATE INDEX "convites_abertos_igreja_id_idx" ON "convites_abertos"("igreja_id");

ALTER TABLE "convites_abertos" ADD CONSTRAINT "convites_abertos_igreja_id_fkey"
    FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
