-- CreateEnum
CREATE TYPE "PapelGlobal" AS ENUM ('ADMIN', 'MEMBRO');

-- CreateEnum
CREATE TYPE "PapelGrupo" AS ENUM ('LIDER', 'MEMBRO');

-- CreateEnum
CREATE TYPE "PapelArea" AS ENUM ('COORDENADOR', 'MEMBRO');

-- CreateEnum
CREATE TYPE "StatusEscala" AS ENUM ('PENDENTE', 'CONFIRMADO', 'RECUSADO');

-- CreateEnum
CREATE TYPE "TipoRegra" AS ENUM ('FIXO', 'RODIZIO');

-- CreateEnum
CREATE TYPE "UnidadeRodizio" AS ENUM ('CULTO', 'FIM_DE_SEMANA');

-- CreateEnum
CREATE TYPE "TipoAnexo" AS ENUM ('PDF', 'AUDIO', 'IMAGEM');

-- CreateEnum
CREATE TYPE "CanalNotificacao" AS ENUM ('WEB_PUSH', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "StatusNotificacao" AS ENUM ('PENDENTE', 'ENVIADA', 'FALHOU', 'CANCELADA');

-- CreateTable
CREATE TABLE "igrejas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "igrejas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT,
    "senha_hash" TEXT,
    "papel_global" "PapelGlobal" NOT NULL DEFAULT 'MEMBRO',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "email_verificado" BOOLEAN NOT NULL DEFAULT false,
    "ultimo_login" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "areas" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "funcoes" (
    "id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "funcoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario_funcoes" (
    "usuario_id" TEXT NOT NULL,
    "funcao_id" TEXT NOT NULL,

    CONSTRAINT "usuario_funcoes_pkey" PRIMARY KEY ("usuario_id","funcao_id")
);

-- CreateTable
CREATE TABLE "grupos" (
    "id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "grupos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupo_membros" (
    "grupo_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "papel" "PapelGrupo" NOT NULL DEFAULT 'MEMBRO',

    CONSTRAINT "grupo_membros_pkey" PRIMARY KEY ("grupo_id","usuario_id")
);

-- CreateTable
CREATE TABLE "area_membros" (
    "area_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "papel" "PapelArea" NOT NULL DEFAULT 'MEMBRO',

    CONSTRAINT "area_membros_pkey" PRIMARY KEY ("area_id","usuario_id")
);

-- CreateTable
CREATE TABLE "musicas" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "artista" TEXT,
    "tom_original" TEXT,
    "bpm" INTEGER,
    "letra" TEXT,
    "cifra" TEXT,
    "link_youtube" TEXT,
    "link_spotify" TEXT,
    "observacoes" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "musicas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "musica_tags" (
    "musica_id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,

    CONSTRAINT "musica_tags_pkey" PRIMARY KEY ("musica_id","tag_id")
);

-- CreateTable
CREATE TABLE "musica_anexos" (
    "id" TEXT NOT NULL,
    "musica_id" TEXT NOT NULL,
    "tipo" "TipoAnexo" NOT NULL,
    "nome_arquivo" TEXT NOT NULL,
    "chave_storage" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "musica_anexos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culto_modelos" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "dia_semana" INTEGER NOT NULL,
    "hora" TEXT NOT NULL,
    "remoto" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "culto_modelos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culto_modelo_grupos" (
    "modelo_id" TEXT NOT NULL,
    "grupo_id" TEXT NOT NULL,

    CONSTRAINT "culto_modelo_grupos_pkey" PRIMARY KEY ("modelo_id","grupo_id")
);

-- CreateTable
CREATE TABLE "culto_modelo_vagas" (
    "id" TEXT NOT NULL,
    "modelo_id" TEXT NOT NULL,
    "funcao_id" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "obrigatoria" BOOLEAN NOT NULL DEFAULT true,
    "ativa_por_padrao" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "culto_modelo_vagas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regras_escala" (
    "id" TEXT NOT NULL,
    "modelo_id" TEXT NOT NULL,
    "funcao_id" TEXT NOT NULL,
    "tipo" "TipoRegra" NOT NULL,
    "grupo_id" TEXT,
    "unidade" "UnidadeRodizio" NOT NULL DEFAULT 'CULTO',
    "a_cada_semanas" INTEGER NOT NULL DEFAULT 1,
    "ancora" DATE,

    CONSTRAINT "regras_escala_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regra_pessoas" (
    "regra_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "regra_pessoas_pkey" PRIMARY KEY ("regra_id","usuario_id")
);

-- CreateTable
CREATE TABLE "eventos" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "modelo_id" TEXT,
    "titulo" TEXT NOT NULL,
    "data_hora" TIMESTAMP(3) NOT NULL,
    "local" TEXT,
    "remoto" BOOLEAN NOT NULL DEFAULT false,
    "link_transmissao" TEXT,
    "observacoes" TEXT,
    "publicado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento_grupos" (
    "evento_id" TEXT NOT NULL,
    "grupo_id" TEXT NOT NULL,

    CONSTRAINT "evento_grupos_pkey" PRIMARY KEY ("evento_id","grupo_id")
);

-- CreateTable
CREATE TABLE "evento_musicas" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "musica_id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "tom_usado" TEXT,

    CONSTRAINT "evento_musicas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento_vagas" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "funcao_id" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "obrigatoria" BOOLEAN NOT NULL DEFAULT true,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "evento_vagas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalas" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "funcao_id" TEXT NOT NULL,
    "status" "StatusEscala" NOT NULL DEFAULT 'PENDENTE',
    "motivo" TEXT,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "escalas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "indisponibilidades" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "data_inicio" DATE NOT NULL,
    "data_fim" DATE NOT NULL,
    "motivo" TEXT,

    CONSTRAINT "indisponibilidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "familia_id" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "revogado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "convites" (
    "id" TEXT NOT NULL,
    "igreja_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "papel_global" "PapelGlobal" NOT NULL DEFAULT 'MEMBRO',
    "token_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "usado_em" TIMESTAMP(3),
    "criado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reset_senha" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "usado_em" TIMESTAMP(3),

    CONSTRAINT "reset_senha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacoes" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "canal" "CanalNotificacao" NOT NULL,
    "tipo" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "agendada_para" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "StatusNotificacao" NOT NULL DEFAULT 'PENDENTE',
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "enviada_em" TIMESTAMP(3),

    CONSTRAINT "notificacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT,
    "entidade" TEXT NOT NULL,
    "entidade_id" TEXT NOT NULL,
    "acao" TEXT NOT NULL,
    "detalhes" JSONB,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "usuarios_email_idx" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "areas_igreja_id_nome_key" ON "areas"("igreja_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "funcoes_area_id_nome_key" ON "funcoes"("area_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "grupos_area_id_nome_key" ON "grupos"("area_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "tags_igreja_id_nome_key" ON "tags"("igreja_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "culto_modelos_igreja_id_nome_key" ON "culto_modelos"("igreja_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "culto_modelo_vagas_modelo_id_funcao_id_key" ON "culto_modelo_vagas"("modelo_id", "funcao_id");

-- CreateIndex
CREATE INDEX "eventos_data_hora_idx" ON "eventos"("data_hora");

-- CreateIndex
CREATE INDEX "evento_musicas_evento_id_ordem_idx" ON "evento_musicas"("evento_id", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "evento_vagas_evento_id_funcao_id_key" ON "evento_vagas"("evento_id", "funcao_id");

-- CreateIndex
CREATE INDEX "escalas_usuario_id_idx" ON "escalas"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "escalas_evento_id_usuario_id_funcao_id_key" ON "escalas"("evento_id", "usuario_id", "funcao_id");

-- CreateIndex
CREATE INDEX "indisponibilidades_usuario_id_data_inicio_data_fim_idx" ON "indisponibilidades"("usuario_id", "data_inicio", "data_fim");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_usuario_id_idx" ON "refresh_tokens"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "convites_token_hash_key" ON "convites"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "reset_senha_token_hash_key" ON "reset_senha"("token_hash");

-- CreateIndex
CREATE INDEX "notificacoes_status_agendada_para_idx" ON "notificacoes"("status", "agendada_para");

-- CreateIndex
CREATE INDEX "audit_log_entidade_entidade_id_idx" ON "audit_log"("entidade", "entidade_id");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funcoes" ADD CONSTRAINT "funcoes_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_funcoes" ADD CONSTRAINT "usuario_funcoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_funcoes" ADD CONSTRAINT "usuario_funcoes_funcao_id_fkey" FOREIGN KEY ("funcao_id") REFERENCES "funcoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos" ADD CONSTRAINT "grupos_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_membros" ADD CONSTRAINT "grupo_membros_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_membros" ADD CONSTRAINT "grupo_membros_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "area_membros" ADD CONSTRAINT "area_membros_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "area_membros" ADD CONSTRAINT "area_membros_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "musicas" ADD CONSTRAINT "musicas_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "musica_tags" ADD CONSTRAINT "musica_tags_musica_id_fkey" FOREIGN KEY ("musica_id") REFERENCES "musicas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "musica_tags" ADD CONSTRAINT "musica_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "musica_anexos" ADD CONSTRAINT "musica_anexos_musica_id_fkey" FOREIGN KEY ("musica_id") REFERENCES "musicas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culto_modelos" ADD CONSTRAINT "culto_modelos_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culto_modelo_grupos" ADD CONSTRAINT "culto_modelo_grupos_modelo_id_fkey" FOREIGN KEY ("modelo_id") REFERENCES "culto_modelos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culto_modelo_grupos" ADD CONSTRAINT "culto_modelo_grupos_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culto_modelo_vagas" ADD CONSTRAINT "culto_modelo_vagas_modelo_id_fkey" FOREIGN KEY ("modelo_id") REFERENCES "culto_modelos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culto_modelo_vagas" ADD CONSTRAINT "culto_modelo_vagas_funcao_id_fkey" FOREIGN KEY ("funcao_id") REFERENCES "funcoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regras_escala" ADD CONSTRAINT "regras_escala_modelo_id_fkey" FOREIGN KEY ("modelo_id") REFERENCES "culto_modelos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regras_escala" ADD CONSTRAINT "regras_escala_funcao_id_fkey" FOREIGN KEY ("funcao_id") REFERENCES "funcoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regras_escala" ADD CONSTRAINT "regras_escala_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regra_pessoas" ADD CONSTRAINT "regra_pessoas_regra_id_fkey" FOREIGN KEY ("regra_id") REFERENCES "regras_escala"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regra_pessoas" ADD CONSTRAINT "regra_pessoas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_modelo_id_fkey" FOREIGN KEY ("modelo_id") REFERENCES "culto_modelos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_grupos" ADD CONSTRAINT "evento_grupos_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_grupos" ADD CONSTRAINT "evento_grupos_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_musicas" ADD CONSTRAINT "evento_musicas_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_musicas" ADD CONSTRAINT "evento_musicas_musica_id_fkey" FOREIGN KEY ("musica_id") REFERENCES "musicas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_vagas" ADD CONSTRAINT "evento_vagas_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_vagas" ADD CONSTRAINT "evento_vagas_funcao_id_fkey" FOREIGN KEY ("funcao_id") REFERENCES "funcoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalas" ADD CONSTRAINT "escalas_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalas" ADD CONSTRAINT "escalas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalas" ADD CONSTRAINT "escalas_funcao_id_fkey" FOREIGN KEY ("funcao_id") REFERENCES "funcoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indisponibilidades" ADD CONSTRAINT "indisponibilidades_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convites" ADD CONSTRAINT "convites_igreja_id_fkey" FOREIGN KEY ("igreja_id") REFERENCES "igrejas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reset_senha" ADD CONSTRAINT "reset_senha_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Anexar ao final da migration inicial (prisma migrate dev --create-only) antes de aplicar.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS musicas_busca_trgm ON musicas
  USING gin ((coalesce(titulo,'') || ' ' || coalesce(artista,'') || ' ' || coalesce(letra,'')) gin_trgm_ops);
