import { describe, expect, it } from "vitest";
import { separarLetraECifra } from "@/lib/buscar-cifra";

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
    // A cifra mantém as linhas da letra (acordes sobre a letra, como no texto colado).
    expect(r.cifra).toContain("Linha um da letra");
  });

  it("texto só com letra não inventa cifra", () => {
    const r = separarLetraECifra("Uma linha de letra\nOutra linha de letra");
    expect(r.cifra).toBeUndefined();
    expect(r.letra).toBe("Uma linha de letra\nOutra linha de letra");
  });
});
