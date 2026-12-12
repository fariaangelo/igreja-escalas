import { describe, expect, it } from "vitest";
import { ehFuncaoVocal } from "@/lib/vocal";

describe("função vocal liberada", () => {
  it("reconhece Vocal e sinônimos de canto", () => {
    for (const nome of ["Vocal", "Vocais", "Vocalista", "Backing Vocal", "Cantor", "Cantora"]) {
      expect(ehFuncaoVocal(nome), nome).toBe(true);
    }
  });

  it("não libera instrumentos nem outras funções", () => {
    for (const nome of ["Violão", "Guitarra", "Baixo", "Teclado", "Bateria", "Mesa de som"]) {
      expect(ehFuncaoVocal(nome), nome).toBe(false);
    }
  });
});
