// Separação letra/cifra e extração de páginas de cifra (CifraClub e similares).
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

function decodificarEntidades(html: string): string {
  return html
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#0?39;/gi, "'")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
}

/** Do HTML de uma página de cifra, extrai o maior bloco <pre> (onde mora a cifra) e separa. */
export function extrairDoHtmlDeCifra(html: string): { letra?: string; cifra?: string; tomOriginal?: string } | null {
  const blocos = [...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/gi)]
    .map((m) => decodificarEntidades(m[1]).trim())
    .filter((b) => b.length > 40)
    .sort((a, b) => b.length - a.length);
  const melhor = blocos[0];
  if (!melhor) return null;
  const separado = separarLetraECifra(melhor);
  // Sem nenhum acorde detectado não é cifra (era só um bloco de texto qualquer).
  return separado.tomOriginal ? separado : null;
}

/** Do markdown de um leitor de páginas (ex.: r.jina.ai), limpa navegação e separa letra/cifra. */
export function extrairDoMarkdownLeitor(md: string): { letra?: string; cifra?: string; tomOriginal?: string } | null {
  const limpas = md.split("\n").filter((l) => {
    const t = l.trim();
    if (/^!\[.*\]\(.*\)\s*$/.test(t)) return false; // imagem solta
    if (/^\[.*\]\(https?:\/\/[^)]+\)\s*$/.test(t)) return false; // link solto (menu)
    if (/^- \[.*\]\(https?:\/\//.test(t)) return false; // item de menu
    return true;
  });
  const separado = separarLetraECifra(limpas.join("\n"));
  // Exige acordes de verdade: sem acorde detectado, era só navegação/texto solto.
  return separado.tomOriginal ? separado : null;
}

export function tituloDaPagina(htmlOuMd: string): string | undefined {
  const tag = htmlOuMd.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]
    ?? htmlOuMd.match(/^Title:\s*(.+)$/m)?.[1];
  if (!tag) return undefined;
  return decodificarEntidades(tag)
    .replace(/\s*[-|]\s*(Cifra\s*Club|CifraClub).*$/i, "")
    .replace(/\s*[-|]\s*LETRAS.*$/i, "")
    .trim() || undefined;
}

export function tomDoTexto(texto: string): string | undefined {
  const m = texto.match(/\b(?:Tom|Key|Tonalidade)\s*[:=]?\s*([A-G](#|b)?m?)/i);
  return m ? m[1] : undefined;
}
