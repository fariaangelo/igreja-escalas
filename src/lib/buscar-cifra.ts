// Separação letra/cifra de um texto colado manualmente.
// Funções puras (sem rede) para poder testar e reaproveitar no servidor.

export type ResultadoCifra = {
  titulo: string;
  artista?: string;
  letra?: string;
  cifra?: string;
  tomOriginal?: string;
  fonteUrl?: string;
  fonte?: string;
};

// Um símbolo de acorde: D, Dm, D7, D7M, F#, Bb, Em7, G/B, A/C#, Cmaj7, Dsus4, E7M/Ab...
const ACORDE = /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add|M)?\d{0,2}(\([^)]+\))?(\/[A-G](#|b)?)?$/;

function ehAcorde(token: string): boolean {
  return ACORDE.test(token.replace(/[,;:]+$/, ""));
}

export function ehLinhaDeAcordes(linha: string): boolean {
  const tokens = linha.trim().split(/\s+/).filter((t) => t && t !== "|");
  if (!tokens.length) return false;
  const acordes = tokens.filter(ehAcorde).length;
  return acordes >= 1 && acordes / tokens.length >= 0.5;
}

export function primeiroAcorde(linha: string): string | undefined {
  for (const t of linha.trim().split(/\s+/)) {
    const limpo = t.replace(/[,;:]+$/, "");
    if (ehAcorde(limpo)) return limpo;
  }
  return undefined;
}

/** Separa um texto colado (letra com acordes) em letra e cifra, detectando o tom pelo 1º acorde. */
export function separarLetraECifra(texto: string): { letra?: string; cifra?: string; tomOriginal?: string } {
  const linhasLetra: string[] = [];
  const linhasCifra: string[] = [];
  let tomOriginal: string | undefined;
  for (const linha of texto.replace(/\r\n?/g, "\n").split("\n")) {
    const limpa = linha.trim();
    if (!limpa) {
      if (linhasLetra[linhasLetra.length - 1] !== "") linhasLetra.push("");
      if (linhasCifra[linhasCifra.length - 1] !== "") linhasCifra.push("");
      continue;
    }
    if (ehLinhaDeAcordes(linha)) {
      tomOriginal ??= primeiroAcorde(linha);
      linhasCifra.push(linha.trimEnd());
    } else {
      linhasLetra.push(limpa);
      linhasCifra.push(linha.trimEnd());
    }
  }
  const letra = linhasLetra.join("\n").trim() || undefined;
  // Sem nenhum acorde no texto, não é cifra — é só letra (não duplicar nas duas saídas).
  const cifra = tomOriginal ? linhasCifra.join("\n").trim() || undefined : undefined;
  return { letra, cifra, tomOriginal };
}
