-- AlterTable: troca obrigatória de senha no primeiro login (senha temporária dada pelo admin).
ALTER TABLE "usuarios" ADD COLUMN "deve_trocar_senha" BOOLEAN NOT NULL DEFAULT false;
