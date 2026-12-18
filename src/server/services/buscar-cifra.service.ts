import { HttpError } from "@/server/http";
import { exigir, podeCadastrarMusica, type Contexto } from "@/server/auth/permissoes";
import { ehLinhaDeAcordes, separarLetraECifra, type ResultadoCifra } from "@/lib/buscar-cifra";
import { normalizarNome } from "@/lib/normalizar-nome";

const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

function exigirPodeBuscar(ctx: Contexto) {
  exigir(podeCadastrarMusica(ctx), "Só quem pode editar louvores pode buscar/importar cifras.");
}

// Busca automática de letra (API aberta lyrics.ovh — sem chave; devolve só a letra, sem cifra).
export async function buscarLetraOnline(ctx: Contexto, dados: { titulo: string; artista: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  const titulo = dados.titulo.trim();
  const artista = dados.artista.trim();
  if (!titulo) throw new HttpError(400, "Informe o título do louvor para buscar.");
  if (!artista) throw new HttpError(400, "Informe o artista para buscar a letra (a API precisa dos dois).");
  const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artista)}/${encodeURIComponent(titulo)}`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
  } catch {
    throw new HttpError(502, "Não consegui acessar o serviço de letras agora. Tente de novo em instantes.");
  }
  if (!res.ok) throw new HttpError(404, `Não encontrei letra para “${titulo}” de ${artista}. Confira título/artista ou cole a letra manualmente.`);
  const j = (await res.json().catch(() => ({}))) as { lyrics?: string };
  const letra = j.lyrics?.trim();
  if (!letra) throw new HttpError(404, "A busca voltou sem letra para este louvor.");
  return { titulo: normalizarNome(titulo), artista: normalizarNome(artista), letra, fonte: "Busca automática (lyrics.ovh)" };
}

// Busca automática de cifra no Cifras.com.br (busca aberta + página da cifra).
const CIFRAS_BASE = "https://www.cifras.com.br";

type HitCifras = {
  TITULO: string;
  ARTISTA: string;
  COD_ARTISTA: string;
  COD_TITULO: string;
  QT_HITS?: number;
};

function normalizarBusca(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function palavras(s: string): string[] {
  return normalizarBusca(s).split(" ").filter((p) => p.length > 2);
}

function artistaCombina(hitArtista: string, artista: string): boolean {
  const a = normalizarBusca(artista);
  const ha = normalizarBusca(hitArtista);
  if (!a) return true;
  if (ha === a || ha.includes(a) || a.includes(ha)) return true;
  const p = palavras(artista);
  const ph = new Set(palavras(hitArtista));
  return p.length > 0 && p.every((w) => ph.has(w));
}

function pontuarHit(hit: HitCifras, titulo: string, artista: string): number {
  const t = normalizarBusca(titulo);
  const ht = normalizarBusca(hit.TITULO);
  const a = normalizarBusca(artista);
  const ha = normalizarBusca(hit.ARTISTA);
  let pontos = 0;
  if (ht === t) pontos += 100;
  else if (ht.includes(t) || t.includes(ht)) pontos += 50;
  else {
    const pht = new Set(palavras(hit.TITULO));
    pontos += palavras(titulo).filter((p) => pht.has(p)).length * 8;
  }
  if (a) {
    if (ha === a) pontos += 40;
    else if (ha.includes(a) || a.includes(ha)) pontos += 25;
    else {
      const pha = new Set(palavras(hit.ARTISTA));
      pontos += palavras(artista).filter((p) => pha.has(p)).length * 6;
    }
  }
  return pontos;
}

function decodificarHtml(texto: string): string {
  const nomeadas: Record<string, string> = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  };
  return texto
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (todo, ent: string) => {
      if (ent[0] === "#") {
        const code = ent[1].toLowerCase() === "x" ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : todo;
      }
      return nomeadas[ent.toLowerCase()] ?? todo;
    });
}

async function buscarCifras(termo: string): Promise<HitCifras[]> {
  let res: Response;
  try {
    res = await fetch(`${CIFRAS_BASE}/api/search?q=${encodeURIComponent(termo)}`, {
      headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "pt-BR,pt;q=0.9" },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
  } catch {
    throw new HttpError(502, "Não consegui acessar o serviço de cifras agora. Tente de novo em instantes.");
  }
  if (!res.ok) throw new HttpError(502, "O serviço de cifras respondeu com erro. Tente de novo em instantes.");
  const j = (await res.json().catch(() => ({}))) as { songs?: { hits?: HitCifras[] } };
  return j.songs?.hits ?? [];
}

export async function buscarCifraOnline(ctx: Contexto, dados: { titulo: string; artista?: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  const titulo = dados.titulo.trim();
  const artista = (dados.artista ?? "").trim();
  if (!titulo) throw new HttpError(400, "Informe o título do louvor para buscar a cifra.");

  async function candidatosDe(termo: string): Promise<HitCifras[]> {
    return (await buscarCifras(termo))
      .map((hit) => ({ hit, pontos: pontuarHit(hit, titulo, artista) }))
      .filter((c) => c.pontos >= 8 && artistaCombina(c.hit.ARTISTA, artista))
      .sort((x, y) => y.pontos - x.pontos || (y.hit.QT_HITS ?? 0) - (x.hit.QT_HITS ?? 0))
      .map((c) => c.hit);
  }

  let candidatos = await candidatosDe([titulo, artista].filter(Boolean).join(" "));
  if (!candidatos.length && artista) {
    // Sem artista no termo, tenta só pelo título.
    candidatos = await candidatosDe(titulo);
  }
  if (!candidatos.length) {
    throw new HttpError(
      404,
      artista
        ? `Não encontrei cifra de ${artista} para “${titulo}”. Confira título/artista ou cole a cifra manualmente.`
        : `Não encontrei cifra para “${titulo}”. Confira o título/artista ou cole a cifra manualmente.`,
    );
  }

  // Tenta os melhores resultados até achar uma página com cifra válida.
  let escolhido: HitCifras | null = null;
  let cifra = "";
  let fonteUrl = "";
  let falhouRede = false;
  for (const hit of candidatos.slice(0, 3)) {
    const url = `${CIFRAS_BASE}/cifra/${hit.COD_ARTISTA}/${hit.COD_TITULO}`;
    let pagina: Response;
    try {
      pagina = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "pt-BR,pt;q=0.9" },
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });
    } catch {
      falhouRede = true;
      continue;
    }
    if (!pagina.ok) continue;
    const html = await pagina.text();
    const pre = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1];
    const texto = pre ? decodificarHtml(pre).replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").trim() : "";
    if (texto && texto.split("\n").some((l) => ehLinhaDeAcordes(l))) {
      escolhido = hit;
      cifra = texto;
      fonteUrl = url;
      break;
    }
  }
  if (!escolhido) {
    if (falhouRede) throw new HttpError(502, "Não consegui abrir a página da cifra agora. Tente de novo em instantes.");
    throw new HttpError(404, "Encontrei resultados, mas nenhuma página trouxe uma cifra com acordes. Tente outro título/artista ou cole a cifra.");
  }

  const { tomOriginal } = separarLetraECifra(cifra);
  return {
    titulo: normalizarNome(escolhido.TITULO || titulo),
    artista: normalizarNome(escolhido.ARTISTA || artista),
    cifra,
    tomOriginal,
    fonteUrl,
    fonte: "Busca automática (cifras.com.br)",
  };
}

// Texto copiado da cifra (app/site): separa letra e cifra no servidor.
export async function separarCifraColada(ctx: Contexto, dados: { texto: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  if (!dados.texto.trim()) throw new HttpError(400, "Cole o texto da cifra primeiro.");
  const separado = separarLetraECifra(dados.texto);
  if (!separado.cifra && !separado.letra) throw new HttpError(400, "Não identifiquei letra nem acordes nesse texto.");
  return { titulo: "", ...separado, fonte: "Texto colado manualmente" };
}
