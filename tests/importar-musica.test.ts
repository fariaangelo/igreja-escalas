import { expect, it } from "vitest";
import { normalizarChaveMusica, parseArquivoMusica, parseJsonMusicas, parseTxtMusica } from "@/lib/importar-musica";

it("JSON do HolyLyrics (title/artist/lyrics/songKey) vira nosso formato", () => {
  const json = JSON.stringify({
    title: "Grandes Coisas", artist: "Ministério Teste", lyrics: "Grandes coisas fez o Senhor",
    songKey: "G", bpm: 76, note: "Tom original do CD", vagalumeLink: "https://vagalume/x", archived: false,
  });
  const r = parseArquivoMusica("musica.json", json);
  expect(r).toHaveLength(1);
  expect(r[0]).toMatchObject({
    titulo: "Grandes Coisas", artista: "Ministério Teste", tomOriginal: "G", bpm: 76, ativa: true,
  });
  expect(r[0].letra).toContain("Grandes coisas");
  expect(r[0].observacoes).toContain("Tom original do CD");
  expect(r[0].observacoes).toContain("Vagalume");
});

it("JSON real do HolyLyrics: lyrics.full_text, bpm 0 sem andamento, links em streaming.audio", () => {
  const json = JSON.stringify({
    id: 1758157794088, title: "A Bênção", artist: "", author: "", note: "", copyright: "",
    language: "", key: "", bpm: 0.0, time_sig: "", midi: null, order: "", arrangements: [],
    lyrics: { full_text: "Que o Senhor te abençoe\n\nAmém", full_text_with_comment: "", paragraphs: [] },
    streaming: { audio: { spotify: "https://open.spotify.com/track/x", youtube: "https://youtube.com/watch?v=y" } },
  });
  const r = parseArquivoMusica("A Bênção.json", json);
  expect(r).toHaveLength(1);
  expect(r[0].titulo).toBe("A Bênção");
  expect(r[0].bpm).toBeUndefined(); // 0 = sem andamento: não pode virar erro de validação
  expect(r[0].letra).toBe("Que o Senhor te abençoe\n\nAmém");
  expect(r[0].linkYoutube).toBe("https://youtube.com/watch?v=y");
  expect(r[0].linkSpotify).toBe("https://open.spotify.com/track/x");
});

it("JSON em array e com slides vira lista com letra juntada", () => {
  const r = parseJsonMusicas(JSON.stringify([
    { titulo: "A", artista: "B", slides: [{ text: "Verso 1" }, { text: "Verso 2" }] },
    { nome: "C", tags: "louvor, páscoa" },
  ]));
  expect(r).toHaveLength(2);
  expect(r[0].letra).toBe("Verso 1\n\nVerso 2");
  expect(r[1].tags).toEqual(["louvor", "páscoa"]);
});

it("TXT com rótulos separa título/artista/tom e letra", () => {
  const txt = ["Título: Hino X", "Artista: Coral Y", "Tom: Bb", "BPM: 84", "", "Letra:", "Linha 1", "Linha 2"].join("\n");
  const r = parseTxtMusica(txt, "hino.txt");
  expect(r[0]).toMatchObject({ titulo: "Hino X", artista: "Coral Y", tomOriginal: "Bb", bpm: 84 });
  expect(r[0].letra).toBe("Linha 1\nLinha 2");
});

it("TXT sem rótulos usa título/artista nas duas primeiras linhas", () => {
  const r = parseArquivoMusica("musica.txt", "Meu Hino\nArtista Z\n\nPrimeira linha\nSegunda linha\n");
  expect(r[0].titulo).toBe("Meu Hino");
  expect(r[0].artista).toBe("Artista Z");
  expect(r[0].letra).toBe("Primeira linha\nSegunda linha");
});

it("chave de dedupe ignora acento, caixa e espaços", () => {
  expect(normalizarChaveMusica("Grandes  Coisas", "MINISTÉRIO"))
    .toBe(normalizarChaveMusica("grandes coisas", "ministerio"));
});
