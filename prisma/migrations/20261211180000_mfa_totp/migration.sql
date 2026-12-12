-- AlterTable: campos do MFA/TOTP (segredo criptografado + códigos de recuperação hasheados).
ALTER TABLE "usuarios" ADD COLUMN "totp_secret_enc" TEXT;
ALTER TABLE "usuarios" ADD COLUMN "totp_ativo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "usuarios" ADD COLUMN "totp_recovery_hashes" TEXT;
