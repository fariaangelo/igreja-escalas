import { prisma } from "@/lib/prisma";
import { artistaCombina, similarTitulo } from "@/lib/similaridade";
import { buscarSpotifyMusica } from "@/server/services/spotify.service";
import type { Contexto } from "@/server/auth/permissoes";

// Preenchimento automático dos links do YouTube e do Spotify quando o louvor é
// salvo sem eles. O YouTube é consultado pela página de resultados (mesma busca
// que qualquer pessoa faria no site) e o candidato é escolhido por similaridade
// de título/artista — igual à lógica do Spotify. Falha não quebra o salvamento:
// os links ficam vazios e podem ser preenchidos na mão.

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

type VideoYoutube = { id: string; titulo: string; canal: string };

// O HTML das resultados traz o JSON em ytInitialData (o marcador varia conforme
// a variante da página). Parseamos o JSON e caminhamos até achar videoRenderer;
// se o parse falhar, um fallback por regex ainda encontra os vídeos.
function extrairVideos(html: string): VideoYoutube[] {
  const videos: VideoYoutube[] = [];
  const marcadores = ["var ytInitialData = ", 'window["ytInitialData"] = ', "ytInitialData = "];
  for (const marcador of marcadores) {
    const i = html.indexOf(marcador);
    if (i < 0) continue;
    const inicio = i + marcador.length;
    const fim = html.indexOf(";</script>", inicio);
    if (fim <= inicio) continue;
    let data: unknown;
    try {
      data = JSON.parse(html.slice(inicio, fim));
    } catch {
      continue;
    }
    const visitar = (o: unknown): void => {
      if (!o || typeof o !== "object") return;
      const obj = o as Record<string, any>;
      const v = obj.videoRenderer;
      if (v?.videoId) {
        const linhas = (t: any): string =>
          t?.runs?.map((r: any) => r.text).join("") ?? t?.simpleText ?? "";
        videos.push({ id: String(v.videoId), titulo: linhas(v.title), canal: linhas(v.ownerText) || linhas(v.longBylineText) });
      }
      for (const k in obj) visitar(obj[k]);
    };
    visitar(data);
    if (videos.length) return videos;
  }
  // Fallback: regex direto no HTML (janela curta pegando título e canal).
  const re =
    /"videoRenderer":\{"videoId":"([\w-]{11})"[\s\S]{0,6000}?"title":\{"(?:runs":\[\{"text":"((?:[^"\\]|\\.)*)"\}\]|simpleText":"((?:[^"\\]|\\.)*)")[\s\S]{0,2000}?"(?:ownerText|longBylineText)":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && videos.length < 30) {
    videos.push({ id: m[1], titulo: m[2] ?? m[3] ?? "", canal: m[4] ?? "" });
  }
  return videos;
}

function desescapar(s: string): string {
  return s.replace(/\\u0026/g, "&").replace(/\\"/g, '"').replace(/\\n/g, " ");
}

// Escolhe o melhor vídeo para o título+artista; null quando nada combina
// (melhor deixar vazio do que gravar um vídeo errado).
export async function buscarYoutubeMusica(
  dados: { titulo: string; artista?: string },
): Promise<{ url: string; titulo: string; canal: string } | null> {
  const titulo = dados.titulo.trim();
  const artista = (dados.artista ?? "").trim();
  if (!titulo) return null;
  const q = [titulo, artista].filter(Boolean).join(" ");
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=pt&gl=BR`;
  let html: string;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8" },
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    html = await res.text();
  } catch {
    return null;
  }

  const candidatos = extrairVideos(html).map((v) => {
    const tituloSim = similarTitulo(v.titulo, titulo);
    const artistaOk = !artista || artistaCombina(v.canal, artista) || artistaCombina(v.titulo, artista);
    const canalOk = !artista || artistaCombina(v.canal, artista);
    return { v, tituloSim, artistaOk, canalOk, pontos: tituloSim * 100 + (artistaOk ? 40 : 0) + (canalOk ? 25 : 0) };
  });
  const melhores = candidatos.filter((c) => c.artistaOk && c.tituloSim >= 0.5).sort((a, b) => b.pontos - a.pontos);
  if (!melhores.length) return null;
  const escolhido = melhores[0].v;
  return {
    url: `https://www.youtube.com/watch?v=${escolhido.id}`,
    titulo: desescapar(escolhido.titulo),
    canal: desescapar(escolhido.canal),
  };
}

export type LinksPreenchidos = {
  linkYoutube: string | null;
  linkSpotify: string | null;
  fontes: string[];
};

// Completa os links que faltam em um louvor já salvo. O chamador decide quais
// campos podem ser preenchidos (`campos.youtube`/`campos.spotify`) — assim um
// link apagado na mão não volta sozinho.
export async function preencherLinksAusentes(
  ctx: Contexto,
  musicaId: string,
  campos: { youtube: boolean; spotify: boolean },
): Promise<LinksPreenchidos | null> {
  const m = await prisma.musica.findFirst({
    where: { id: musicaId, igrejaId: ctx.igrejaId },
    select: { titulo: true, artista: true, linkYoutube: true, linkSpotify: true },
  });
  if (!m) return null;
  const semYoutube = campos.youtube && !m.linkYoutube?.trim();
  const semSpotify = campos.spotify && !m.linkSpotify?.trim();
  if (!semYoutube && !semSpotify) return null;

  const busca = { titulo: m.titulo, artista: m.artista ?? undefined };
  const [yt, sp] = await Promise.allSettled([
    semYoutube ? buscarYoutubeMusica(busca) : Promise.resolve(null),
    semSpotify ? buscarSpotifyMusica(ctx, busca).then((r) => r.url) : Promise.resolve(null),
  ]);

  const linkYoutube = yt.status === "fulfilled" ? yt.value?.url ?? null : null;
  const linkSpotify = sp.status === "fulfilled" ? sp.value : null;
  const fontes: string[] = [];
  if (linkYoutube) fontes.push("YouTube");
  if (linkSpotify) fontes.push("Spotify");
  if (!fontes.length) return { linkYoutube: null, linkSpotify: null, fontes };

  await prisma.musica.update({
    where: { id: musicaId },
    data: {
      ...(linkYoutube ? { linkYoutube } : {}),
      ...(linkSpotify ? { linkSpotify } : {}),
    },
  });
  return { linkYoutube: linkYoutube ?? m.linkYoutube, linkSpotify: linkSpotify ?? m.linkSpotify, fontes };
}
