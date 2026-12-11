-- CreateTable: vínculo música <-> grupo de louvor (visibilidade por grupo).
CREATE TABLE "musica_grupos" (
    "musica_id" TEXT NOT NULL,
    "grupo_id" TEXT NOT NULL,

    CONSTRAINT "musica_grupos_pkey" PRIMARY KEY ("musica_id","grupo_id")
);

-- AddForeignKey
ALTER TABLE "musica_grupos" ADD CONSTRAINT "musica_grupos_musica_id_fkey" FOREIGN KEY ("musica_id") REFERENCES "musicas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "musica_grupos" ADD CONSTRAINT "musica_grupos_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
