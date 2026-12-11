-- Anexar ao final da migration inicial (prisma migrate dev --create-only) antes de aplicar.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS musicas_busca_trgm ON musicas
  USING gin ((coalesce(titulo,'') || ' ' || coalesce(artista,'') || ' ' || coalesce(letra,'')) gin_trgm_ops);
