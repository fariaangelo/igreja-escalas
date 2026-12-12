import { describe, expect, it } from "vitest";
import { extrairDoHtmlDeCifra, extrairDoMarkdownLeitor, separarLetraECifra } from "@/lib/buscar-cifra";

describe("separarLetraECifra", () => {
  it("separa linhas de acordes da letra e detecta o tom", () => {
    const texto = [
      "Intro: D  A  Bm  G",
      "D                A",
      "Linha um da letra",
      "Bm               G",
      "Linha dois da letra",
      "",
      " refrão vem agora",
    ].join("\n");
    const r = separarLetraECifra(texto);
    expect(r.tomOriginal).toBe("D");
    expect(r.letra).toContain("Linha um da letra");
    expect(r.letra).toContain("refrão vem agora");
    expect(r.cifra).toContain("D                A");
    // A cifra mantém as linhas da letra (acordes sobre a letra, como no CifraClub).
    expect(r.cifra).toContain("Linha um da letra");
  });

  it("texto só com letra não inventa cifra", () => {
    const r = separarLetraECifra("Uma linha de letra\nOutra linha de letra");
    expect(r.cifra).toBeUndefined();
    expect(r.letra).toBe("Uma linha de letra\nOutra linha de letra");
  });
});

describe("extração de página", () => {
  it("HTML: pega o maior <pre> como cifra", () => {
    const html = `<html><head><title>Musica X - Cifra Club</title></head><body><pre>menu\ninício</pre><pre>G        C\nLinha cantada aqui\nEm       D\nOutra linha cantada</pre></body></html>`;
    const r = extrairDoHtmlDeCifra(html);
    expect(r?.cifra).toContain("G        C");
    expect(r?.letra).toContain("Linha cantada aqui");
    expect(r?.tomOriginal).toBe("G");
  });

  it("markdown de leitor: ignora menu/links e separa a cifra", () => {
    const md = [
      "Title: Musica Y - Cifra Club",
      "",
      "[Página inicial](https://www.cifraclub.com.br/)",
      "[Entrar](https://www.cifraclub.com.br/login/)",
      "",
      "A7M        C#m7",
      "Linha do leitor aqui",
      "F#m7       E",
      "Segunda linha do leitor",
    ].join("\n");
    const r = extrairDoMarkdownLeitor(md);
    expect(r?.cifra).toContain("A7M");
    expect(r?.letra).toContain("Linha do leitor aqui");
    expect(r?.letra).not.toContain("Página inicial");
  });

  it("sem bloco de cifra retorna null", () => {
    expect(extrairDoHtmlDeCifra("<html><body><p>oi</p></body></html>")).toBeNull();
    expect(extrairDoMarkdownLeitor("só texto corrido sem acordes nenhum aqui")).toBeNull();
  });
});
