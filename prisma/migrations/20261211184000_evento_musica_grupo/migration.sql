-- AlterTable: louvor do culto passa a pertencer a um grupo de louvor do evento (máx. 3 por grupo, validado no serviço).
ALTER TABLE "evento_musicas" ADD COLUMN "grupo_id" TEXT;

-- AddForeignKey
ALTER TABLE "evento_musicas" ADD CONSTRAINT "evento_musicas_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
