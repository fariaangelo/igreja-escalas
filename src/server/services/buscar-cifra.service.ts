import { HttpError } from "@/server/http";
import { exigir, podeCadastrarMusica, type Contexto } from "@/server/auth/permissoes";
import {
  extrairDoHtmlDeCifra, extrairDoMarkdownLeitor, separarLetraECifra, tituloDaPagina, tomDoTexto,
  type ResultadoCifra,
} from "@/lib/buscar-cifra";

const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

function exigirPodeBuscar(ctx: Contexto) {
  exigir(podeCadastrarMusica(ctx), "Só quem pode editar músicas pode buscar/importar cifras.");
}

// Busca automática de letra (API aberta lyrics.ovh — sem chave; devolve só a letra, sem cifra).
export async function buscarLetraOnline(ctx: Contexto, dados: { titulo: string; artista: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  const titulo = dados.titulo.trim();
  const artista = dados.artista.trim();
  if (!titulo) throw new HttpError(400, "Informe o título da música para buscar.");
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
  if (!letra) throw new HttpError(404, "A busca voltou sem letra para esta música.");
  return { titulo, artista, letra, fonte: "Busca automática (lyrics.ovh)" };
}

const HOSTS_PERMITIDOS = ["cifraclub.com.br", "cifraclub.com", "letras.mus.br"];

function validarUrlPermitida(urlBruta: string): URL {
  let url: URL;
  try { url = new URL(urlBruta.trim()); } catch { throw new HttpError(400, "Link inválido. Cole a URL completa da música."); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || !HOSTS_PERMITIDOS.some((h) => host === h || host.endsWith(`.${h}`)))
    throw new HttpError(400, "Só aceito links de cifraclub.com.br, cifraclub.com ou letras.mus.br.");
  return url;
}

// Importa pelo link da página da música (ex.: CifraClub).
// Tenta o acesso direto e, se o site bloquear robôs, um leitor de páginas como reserva.
// Se os dois falharem, orienta o plano B (copiar e colar a cifra no modo manual).
export async function importarDeUrl(ctx: Contexto, dados: { url: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  const url = validarUrlPermitida(dados.url);
  const fonte = url.hostname.includes("letras") ? "Letras" : "CifraClub";

  const tentativas: (() => Promise<string>)[] = [
    async () => {
      const r = await fetch(url.toString(), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    },
    async () => {
      const r = await fetch(`https://r.jina.ai/${url.toString()}`, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    },
  ];

  for (const [indice, tentar] of tentativas.entries()) {
    try {
      const conteudo = await tentar();
      const separado = indice === 0 ? extrairDoHtmlDeCifra(conteudo) : extrairDoMarkdownLeitor(conteudo);
      if (!separado) continue;
      return {
        titulo: tituloDaPagina(conteudo) ?? "",
        letra: separado.letra, cifra: separado.cifra,
        tomOriginal: tomDoTexto(conteudo) ?? separado.tomOriginal,
        fonteUrl: url.toString(), fonte,
      };
    } catch { /* tenta a próxima via */ }
  }
  throw new HttpError(
    502,
    `Não consegui ler a página do ${fonte} automaticamente (o site costuma bloquear acessos de servidor). ` +
    "Abra o link no navegador/app, copie o texto da cifra e use a opção “Colar cifra copiada” abaixo.",
  );
}

// Texto copiado da cifra (app/site): separa letra e cifra no servidor.
export async function separarCifraColada(ctx: Contexto, dados: { texto: string }): Promise<ResultadoCifra> {
  exigirPodeBuscar(ctx);
  if (!dados.texto.trim()) throw new HttpError(400, "Cole o texto da cifra primeiro.");
  const separado = separarLetraECifra(dados.texto);
  if (!separado.cifra && !separado.letra) throw new HttpError(400, "Não identifiquei letra nem acordes nesse texto.");
  return { titulo: "", ...separado, fonte: "Texto colado (CifraClub/app)" };
}
