// Importação de louvores de arquivos do HolyLyrics (JSON/TXT) para o nosso cadastro.
// Formatos aceitos:
//  - JSON do HolyLyrics: objetos com title/artist/lyrics/songKey/bpm/note/vagalumeLink
//    (nomes de campo do modelo deles), sozinho, em array ou dentro de { songs: [...] }.
//  - JSON já no nosso formato (titulo/artista/letra/tomOriginal/bpm...) — mesmos aliases.
//  - TXT: com rótulos "Título:/Artista:/Tom:/BPM:" no início e a letra depois de "Letra:",
//    ou simplesmente título na 1ª linha, artista na 2ª e a letra em seguida.

export type MusicaImportada = {
  titulo: string;
  artista?: string;
  tomOriginal?: string;
  bpm?: number | string;
  letra?: string;
  cifra?: string;
  observacoes?: string;
  linkYoutube?: string;
  linkSpotify?: string;
  tags?: string[];
  ativa?: boolean;
};

/** BPM só vale na faixa 30–300; fora disso (ex.: 0 = "sem andamento" no HolyLyrics) vira undefined. */
export function bpmValido(valor: unknown): number | undefined {
  const n = typeof valor === "number" ? valor
    : typeof valor === "string" && valor.trim() ? Number(valor.trim().replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 30 && n <= 300 ? Math.round(n) : undefined;
}

/** Chave de comparação título+artista (sem acento/caixa/espaços) para dedupe. */
export function normalizarChaveMusica(titulo: string, artista?: string | null): string {
  const norm = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return `${norm(titulo)}|${norm(artista ?? "")}`;
}

function textoDe(valor: unknown): string | undefined {
  if (typeof valor === "string") return valor.trim() || undefined;
  if (typeof valor === "number") return String(valor);
  if (Array.isArray(valor)) {
    const partes = valor.map(textoDe).filter(Boolean);
    return partes.length ? partes.join("\n\n") : undefined;
  }
  if (valor && typeof valor === "object") {
    const o = valor as Record<string, unknown>;
    // full_text é o campo da letra no JSON exportado pelo HolyLyrics.
    for (const k of ["full_text", "fullText", "text", "texto", "lyrics", "letra", "content", "conteudo"]) {
      const t = textoDe(o[k]);
      if (t) return t;
    }
  }
  return undefined;
}

function tagsDe(valor: unknown): string[] | undefined {
  if (typeof valor === "string") {
    const tags = valor.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
    return tags.length ? tags : undefined;
  }
  if (Array.isArray(valor)) {
    const tags = valor.map(textoDe).filter(Boolean) as string[];
    return tags.length ? tags : undefined;
  }
  return undefined;
}

function musicaDeObjeto(bruto: unknown): MusicaImportada | undefined {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return undefined;
  const o = bruto as Record<string, unknown>;
  const pegar = (...chaves: string[]) => {
    for (const c of chaves) {
      const t = textoDe(o[c]);
      if (t) return t;
    }
    return undefined;
  };

  const titulo = pegar("titulo", "título", "title", "nome", "name");
  if (!titulo) return undefined;

  const letra = pegar("letra", "lyrics", "lyric", "text", "texto", "content", "conteudo")
    ?? textoDe(o.slides) ?? textoDe(o.paragrafos) ?? textoDe(o.paragraphs) ?? textoDe(o.verses);

  const observacoes: string[] = [];
  const obs = pegar("observacoes", "observações", "note", "notes", "anotacao", "anotação");
  if (obs) observacoes.push(obs);
  const autor = pegar("author", "autor");
  if (autor) observacoes.push(`Autor: ${autor}`);
  const direitos = pegar("copyright", "direitos");
  if (direitos) observacoes.push(`Copyright: ${direitos}`);
  const vagalume = pegar("vagalumeLink", "vagalume");
  if (vagalume) observacoes.push(`Vagalume: ${vagalume}`);

  const bpm = bpmValido(o.bpm ?? o.tempo);
  const compasso = pegar("time_sig", "timeSig");
  if (compasso) observacoes.push(`Compasso: ${compasso}`);

  // Links no JSON do HolyLyrics ficam em streaming.audio.{youtube,spotify}.
  const streaming = (o.streaming && typeof o.streaming === "object" ? o.streaming : {}) as Record<string, unknown>;
  const audio = (streaming.audio && typeof streaming.audio === "object" ? streaming.audio : {}) as Record<string, unknown>;
  const linkYoutube = pegar("linkYoutube", "linkYouTube", "youtube") ?? textoDe(audio.youtube);
  const linkSpotify = pegar("linkSpotify", "spotify") ?? textoDe(audio.spotify);

  let ativa: boolean | undefined;
  if (typeof o.ativa === "boolean") ativa = o.ativa;
  else if (typeof o.active === "boolean") ativa = o.active;
  if (typeof o.archived === "boolean") ativa = !o.archived;
  if (typeof o.arquivada === "boolean") ativa = !o.arquivada;

  return {
    titulo,
    artista: pegar("artista", "artist", "cantor", "singer", "banda"),
    tomOriginal: pegar("tomOriginal", "tom_original", "tom", "songKey", "key"),
    bpm,
    letra,
    cifra: pegar("cifra", "chord", "chords"),
    observacoes: observacoes.length ? observacoes.join("\n") : undefined,
    linkYoutube,
    linkSpotify,
    tags: tagsDe(o.tags ?? o.etiquetas ?? o.categorias ?? o.categories),
    ativa,
  };
}

function listaDeJson(valor: unknown): MusicaImportada[] {
  if (Array.isArray(valor)) return valor.map(musicaDeObjeto).filter(Boolean) as MusicaImportada[];
  if (valor && typeof valor === "object") {
    const o = valor as Record<string, unknown>;
    for (const chave of ["songs", "musicas", "músicas", "items", "data", "results", "music"]) {
      if (Array.isArray(o[chave])) return listaDeJson(o[chave]);
      if (o[chave] && typeof o[chave] === "object") {
        const um = musicaDeObjeto(o[chave]);
        if (um) return [um];
      }
    }
    const um = musicaDeObjeto(o);
    return um ? [um] : [];
  }
  return [];
}

export function parseJsonMusicas(texto: string): MusicaImportada[] {
  const limpo = texto.trim();
  if (!limpo) return [];
  try {
    return listaDeJson(JSON.parse(limpo));
  } catch {
    // NDJSON: um objeto JSON por linha (algumas exportações em lote).
    const porLinha: MusicaImportada[] = [];
    for (const linha of limpo.split(/\r?\n/)) {
      if (!linha.trim().startsWith("{")) continue;
      try { porLinha.push(...listaDeJson(JSON.parse(linha))); } catch { /* ignora linha inválida */ }
    }
    return porLinha;
  }
}

const ROTULO = /^(t[ií]tulo|title|artista|artist|cantor|tom|key|bpm|autor|author)\s*:\s*(.*)$/i;
const ROTULO_LETRA = /^(letra|lyrics?)\s*:\s*(.*)$/i;

export function parseTxtMusica(texto: string, nomeArquivo = ""): MusicaImportada[] {
  const linhas = texto.replace(/\r\n?/g, "\n").split("\n");
  const campos: Record<string, string> = {};
  let i = 0;
  let naLetra = false;
  const restoLetra: string[] = [];

  while (i < linhas.length) {
    const linha = linhas[i];
    if (naLetra) { restoLetra.push(linha); i++; continue; }
    const mLetra = linha.match(ROTULO_LETRA);
    if (mLetra) {
      naLetra = true;
      if (mLetra[2].trim()) restoLetra.push(mLetra[2]);
      i++;
      continue;
    }
    const m = linha.match(ROTULO);
    if (m) { campos[m[1].toLowerCase()] = m[2].trim(); i++; continue; }
    if (linha.trim() === "") {
      i++;
      if (Object.keys(campos).length) {
        // Fim do cabeçalho rotulado: o resto é a letra — consumindo um
        // eventual rótulo "Letra:" logo adiante para ele não vazar para a letra.
        while (i < linhas.length && linhas[i].trim() === "") i++;
        const rot = i < linhas.length ? linhas[i].match(ROTULO_LETRA) : null;
        if (rot) { if (rot[2].trim()) restoLetra.push(rot[2]); i++; }
        naLetra = true;
      }
      continue;
    }
    break; // primeira linha sem rótulo: letra (ou título) começa aqui
  }
  if (!naLetra) restoLetra.push(...linhas.slice(i));

  let titulo = campos["título"] ?? campos["titulo"] ?? campos["title"] ?? "";
  let artista = campos["artista"] ?? campos["artist"] ?? campos["cantor"] ?? "";
  let letra = restoLetra.join("\n").trim();

  if (!titulo) {
    // Sem rótulos: 1ª linha = título; 2ª (curta) = artista, se houver mais texto depois.
    const resto = letra.split("\n");
    const primeira = resto.findIndex((l) => l.trim() !== "");
    if (primeira === -1) return [];
    titulo = resto[primeira].trim();
    const proximas = resto.slice(primeira + 1);
    const idxArtista = proximas.findIndex((l) => l.trim() !== "");
    if (idxArtista !== -1) {
      const candidata = proximas[idxArtista].trim();
      const depois = proximas.slice(idxArtista + 1).join("\n").trim();
      if (depois && candidata.length <= 80) {
        artista = candidata;
        letra = depois;
      } else {
        letra = proximas.join("\n").trim();
      }
    } else {
      letra = "";
    }
  }

  // Se a letra começar repetindo título (e artista), remove a repetição.
  const linhasLetra = letra.split("\n");
  let ini = 0;
  if (linhasLetra[ini]?.trim().toLowerCase() === titulo.toLowerCase()) ini++;
  if (artista && linhasLetra[ini]?.trim().toLowerCase() === artista.toLowerCase()) ini++;
  if (ini) letra = linhasLetra.slice(ini).join("\n").trim();

  if (!titulo) {
    // Último recurso: nome do arquivo sem extensão.
    titulo = nomeArquivo.replace(/\.[^.]+$/, "").trim();
    if (!titulo) return [];
  }

  const observacoes: string[] = [];
  const autor = campos["autor"] ?? campos["author"];
  if (autor) observacoes.push(`Autor: ${autor}`);

  return [{
    titulo,
    artista: artista || undefined,
    tomOriginal: campos["tom"] ?? campos["key"] ?? undefined,
    bpm: bpmValido(campos["bpm"]),
    letra: letra || undefined,
    observacoes: observacoes.length ? observacoes.join("\n") : undefined,
  }];
}

/** Ponto de entrada do upload: decide JSON ou TXT pelo nome/conteúdo do arquivo. */
export function parseArquivoMusica(nomeArquivo: string, conteudo: string): MusicaImportada[] {
  const limpo = conteudo.trim();
  if (/\.json$/i.test(nomeArquivo) || limpo.startsWith("{") || limpo.startsWith("[")) {
    const doJson = parseJsonMusicas(conteudo);
    if (doJson.length) return doJson;
  }
  return parseTxtMusica(conteudo, nomeArquivo);
}
