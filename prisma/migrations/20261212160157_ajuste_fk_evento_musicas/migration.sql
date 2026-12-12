-- DropForeignKey
ALTER TABLE "evento_musicas" DROP CONSTRAINT "evento_musicas_grupo_id_fkey";

-- AlterTable
ALTER TABLE "email_configs" ALTER COLUMN "atualizado_em" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "evento_musicas" ADD CONSTRAINT "evento_musicas_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
