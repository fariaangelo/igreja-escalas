// Comparação de títulos/artistas para escolher o melhor candidato nas buscas
// (Spotify e YouTube). Tudo normalizado (sem acento, caixa baixa) para comparar
// "Até o fim" com "Ate o Fim - Ao Vivo" sem erro.

export function normalizarBusca(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function palavras(s: string, min = 2): string[] {
  return normalizarBusca(s).split(" ").filter((p) => p.length >= min);
}

export function artistaCombina(nomeTrack: string, artista: string): boolean {
  const a = normalizarBusca(artista);
  const na = normalizarBusca(nomeTrack);
  if (!a) return true;
  if (na === a || na.includes(a) || a.includes(na)) return true;
  const p = palavras(artista);
  const pn = new Set(palavras(nomeTrack));
  return p.length > 0 && p.every((w) => pn.has(w));
}

// 0 a 1: 1 = títulos iguais; 0.9 = um contém o outro; senão, fração das
// palavras do título que aparecem no candidato.
export function similarTitulo(nomeTrack: string, titulo: string): number {
  const t = normalizarBusca(titulo);
  const ht = normalizarBusca(nomeTrack);
  if (!t || !ht) return 0;
  if (ht === t) return 1;
  if (ht.includes(t) || t.includes(ht)) return 0.9;
  const pt = palavras(titulo);
  if (!pt.length) return 0;
  const ph = new Set(palavras(nomeTrack));
  return pt.filter((w) => ph.has(w)).length / pt.length;
}
