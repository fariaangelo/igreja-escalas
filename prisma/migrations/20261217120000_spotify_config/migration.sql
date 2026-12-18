-- CreateTable: credenciais do Spotify (Client ID + Client Secret) por igreja,
-- usadas pela busca automática de links de louvor (client_credentials).
CREATE TABLE "spotify_configs" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "client_id" TEXT,
    "client_secret_enc" TEXT,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "spotify_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "spotify_configs_igreja_id_key" ON "spotify_configs"("igreja_id");

-- AddForeignKey
ALTER TABLE "spotify_configs" ADD CONSTRAINT "spotify_configs_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
