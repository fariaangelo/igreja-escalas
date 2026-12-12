import { HttpError } from "@/server/http";
import { exigir, podeCadastrarMusica, type Contexto } from "@/server/auth/permissoes";
import { separarLetraECifra, type ResultadoCifra } from "@/lib/buscar-cifra";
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

// Texto copiado da cifra (app/site): separa letra e cifra no servidor.
export async function separarCifraColada(ctx: Contexto, dados: { texto: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  if (!dados.texto.trim()) throw new HttpError(400, "Cole o texto da cifra primeiro.");
  const separado = separarLetraECifra(dados.texto);
  if (!separado.cifra && !separado.letra) throw new HttpError(400, "Não identifiquei letra nem acordes nesse texto.");
  return { titulo: "", ...separado, fonte: "Texto colado manualmente" };
}
