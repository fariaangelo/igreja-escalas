-- AlterTable: coluna do logo da igreja (data URL PNG reduzida no navegador).
-- O campo já estava no schema.prisma, mas a migration nunca foi criada —
-- por isso a logomarca não carregava no topo e o upload falhava.
ALTER TABLE "igrejas" ADD COLUMN "logo" TEXT;
