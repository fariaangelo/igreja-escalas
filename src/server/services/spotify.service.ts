import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { exigir, podeAdministrar, podeCadastrarMusica, type Contexto } from "@/server/auth/permissoes";
import { cifrarSegredo, descifrarSegredo } from "@/server/mail/mailer";

// Integração com a API oficial do Spotify (Client Credentials, somente leitura).
// As credenciais são por igreja (Configurações → Spotify), o Client Secret fica
// criptografado (AES-GCM, mesma chave já usada pelo SMTP/MFA) e nunca volta pela API.

const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_API = "https://api.spotify.com/v1";
const UA = "Voluntia (busca automatica de links)";

const textoOpc = z.string().trim().max(255).nullable().optional();
const segredoOpc = z.string().trim().max(500).nullable().optional();

export const salvarSpotifySchema = z.object({
  clientId: textoOpc,
  clientSecret: segredoOpc,
});

export async function obterSpotifyConfig(ctx: Contexto) {
  exigir(podeAdministrar(ctx));
  const cfg = await prisma.spotifyConfig.findUnique({ where: { igrejaId: ctx.igrejaId } });
  const clientId = cfg?.clientId ?? null;
  const temClientSecret = !!cfg?.clientSecretEnc;
  return {
    clientId,
    temClientSecret,
    configurado: !!(clientId && temClientSecret),
    atualizadoEm: cfg?.atualizadoEm ?? null,
  };
}

const cacheToken = new Map<string, { token: string; expiraEm: number }>();

export async function salvarSpotifyConfig(ctx: Contexto, dados: unknown) {
  exigir(podeAdministrar(ctx));
  const d = salvarSpotifySchema.parse(dados);
  const atual = await prisma.spotifyConfig.findUnique({ where: { igrejaId: ctx.igrejaId } });
  const clientId = d.clientId === undefined ? atual?.clientId ?? null : d.clientId || null;
  const clientSecretEnc = d.clientSecret === undefined
    ? atual?.clientSecretEnc ?? null
    : !d.clientSecret ? null : cifrarSegredo(d.clientSecret);
  await prisma.spotifyConfig.upsert({
    where: { igrejaId: ctx.igrejaId },
    create: { igrejaId: ctx.igrejaId, clientId, clientSecretEnc },
    update: { clientId, clientSecretEnc },
  });
  cacheToken.delete(ctx.igrejaId);
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "spotify_config", entidadeId: ctx.igrejaId, acao: "salvar",
    detalhes: { clientId: clientId ? clientId.slice(0, 6) + "…" : null, configurado: !!(clientId && clientSecretEnc) },
  });
  return obterSpotifyConfig(ctx);
}

type TokenResposta = { access_token?: string; expires_in?: number };
type TrackSpotify = {
  id: string;
  name: string;
  artists: { name: string }[];
  album?: { name?: string; images?: { url: string }[] };
  external_urls?: { spotify?: string };
  popularity?: number;
};
type BuscaSpotify = { tracks?: { items?: TrackSpotify[] } };

async function obterToken(igrejaId: string): Promise<string> {
  const cfg = await prisma.spotifyConfig.findUnique({ where: { igrejaId } });
  const secret = descifrarSegredo(cfg?.clientSecretEnc);
  if (!cfg?.clientId || !secret) {
    throw new HttpError(400, "O Spotify ainda não está configurado. Peça ao administrador para preencher em Configurações → Spotify.", "SPOTIFY_NAO_CONFIGURADO");
  }
  const emCache = cacheToken.get(igrejaId);
  if (emCache && emCache.expiraEm > Date.now() + 30_000) return emCache.token;

  let res: Response;
  try {
    res = await fetch(SPOTIFY_TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${cfg.clientId}:${secret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": UA,
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch {
    throw new HttpError(502, "Não consegui falar com o Spotify agora. Tente de novo em instantes.");
  }
  if (res.status === 400 || res.status === 401) {
    throw new HttpError(400, "As credenciais do Spotify foram recusadas. Confira Client ID e Client Secret em Configurações → Spotify.", "SPOTIFY_CREDENCIAIS");
  }
  if (!res.ok) {
    throw new HttpError(502, `O Spotify respondeu com erro (${res.status}). Tente de novo em instantes.`);
  }
  const j = (await res.json().catch(() => ({}))) as TokenResposta;
  if (!j.access_token) throw new HttpError(502, "O Spotify não devolveu o token de acesso. Tente de novo em instantes.");
  cacheToken.set(igrejaId, {
    token: j.access_token,
    expiraEm: Date.now() + (j.expires_in ?? 3600) * 1000,
  });
  return j.access_token;
}

async function buscarNoSpotify(igrejaId: string, params: URLSearchParams): Promise<BuscaSpotify> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const token = await obterToken(igrejaId);
    let res: Response;
    try {
      res = await fetch(`${SPOTIFY_API}/search?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "User-Agent": UA },
        signal: AbortSignal.timeout(12_000),
        cache: "no-store",
      });
    } catch {
      throw new HttpError(502, "Não consegui falar com o Spotify agora. Tente de novo em instantes.");
    }
    if (res.status === 401 && tentativa === 0) {
      cacheToken.delete(igrejaId);
      continue;
    }
    if (res.status === 401) {
      throw new HttpError(400, "As credenciais do Spotify foram recusadas. Confira em Configurações → Spotify.", "SPOTIFY_CREDENCIAIS");
    }
    if (res.status === 429) {
      throw new HttpError(429, "O Spotify limitou as buscas por agora. Tente de novo em instantes.");
    }
    if (!res.ok) {
      throw new HttpError(502, `O Spotify respondeu com erro (${res.status}). Tente de novo em instantes.`);
    }
    return (await res.json().catch(() => ({}))) as BuscaSpotify;
  }
  throw new HttpError(502, "Não consegui consultar o Spotify agora. Tente de novo em instantes.");
}

function normalizarBusca(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function palavras(s: string, min = 2): string[] {
  return normalizarBusca(s).split(" ").filter((p) => p.length >= min);
}

function artistaCombina(nomeTrack: string, artista: string): boolean {
  const a = normalizarBusca(artista);
  const na = normalizarBusca(nomeTrack);
  if (!a) return true;
  if (na === a || na.includes(a) || a.includes(na)) return true;
  const p = palavras(artista);
  const pn = new Set(palavras(nomeTrack));
  return p.length > 0 && p.every((w) => pn.has(w));
}

function similarTitulo(nomeTrack: string, titulo: string): number {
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

export type ResultadoSpotify = {
  titulo: string;
  artista: string;
  album?: string;
  url: string;
  imagem?: string;
  popularidade?: number;
  fonte: string;
};

function linkDoTrack(t: TrackSpotify): string {
  return t.external_urls?.spotify || `https://open.spotify.com/track/${t.id}`;
}

function ordenarCandidatos(tracks: TrackSpotify[], titulo: string, artista: string): TrackSpotify[] {
  const a = artista.trim();
  return tracks
    .map((t) => {
      const tituloSim = similarTitulo(t.name, titulo);
      const artistaOk = !a || t.artists.some((x) => artistaCombina(x.name, a));
      const artistaSim = !a ? 0.5 : t.artists.some((x) => artistaCombina(x.name, a)) ? 1 : 0;
      return { t, tituloSim, artistaOk, pontos: tituloSim * 100 + artistaSim * 55 + (t.popularity ?? 0) / 1000 };
    })
    .filter((c) => c.artistaOk && c.tituloSim >= 0.5)
    .sort((x, y) => y.pontos - x.pontos)
    .map((c) => c.t);
}

// Busca o link do Spotify para o cadastro do louvor (título + artista opcional).
export async function buscarSpotifyMusica(
  ctx: Contexto,
  dados: { titulo: string; artista?: string },
): Promise<ResultadoSpotify> {
  exigir(podeCadastrarMusica(ctx), "Só quem pode editar louvores pode buscar links do Spotify.");
  const titulo = dados.titulo.trim();
  const artista = (dados.artista ?? "").trim();
  if (!titulo) throw new HttpError(400, "Informe o título do louvor para buscar no Spotify.");

  const params = new URLSearchParams({
    q: [titulo, artista].filter(Boolean).join(" "),
    type: "track",
    limit: "10",
    market: "BR",
  });
  const dadosApi = await buscarNoSpotify(ctx.igrejaId, params);
  const tracks = dadosApi.tracks?.items ?? [];
  if (!tracks.length) {
    throw new HttpError(404, `Não encontrei “${titulo}” no Spotify. Confira o título/artista ou cole o link manualmente.`);
  }
  const melhores = ordenarCandidatos(tracks, titulo, artista);
  if (!melhores.length) {
    throw new HttpError(
      404,
      artista
        ? `Não encontrei no Spotify um resultado de ${artista} para “${titulo}”. Confira título/artista ou cole o link manualmente.`
        : `Não encontrei no Spotify um resultado compatível com “${titulo}”. Confira título/artista ou cole o link manualmente.`,
    );
  }
  const escolhido = melhores[0];
  const nomeArtista = escolhido.artists.map((x) => x.name).join(", ");
  return {
    titulo: escolhido.name,
    artista: nomeArtista,
    album: escolhido.album?.name,
    url: linkDoTrack(escolhido),
    imagem: escolhido.album?.images?.[0]?.url,
    popularidade: escolhido.popularity,
    fonte: "Busca automática (Spotify)",
  };
}

// Testa as credenciais salvas (token + uma busca simples).
export async function testarSpotify(ctx: Contexto) {
  exigir(podeAdministrar(ctx));
  const params = new URLSearchParams({ q: "Grande é o Senhor", type: "track", limit: "1", market: "BR" });
  const dados = await buscarNoSpotify(ctx.igrejaId, params);
  const t = dados.tracks?.items?.[0];
  return {
    ok: true,
    exemplo: t
      ? { titulo: t.name, artista: t.artists.map((x) => x.name).join(", "), url: linkDoTrack(t) }
      : null,
  };
}
