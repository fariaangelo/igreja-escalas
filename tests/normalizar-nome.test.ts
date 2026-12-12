import { describe, expect, it } from "vitest";
import { normalizarNome } from "@/lib/normalizar-nome";

describe("normalizarNome", () => {
  it("primeira letra maiúscula e o restante minúsculo", () => {
    expect(normalizarNome("GRANDES COISAS QUE ELE FEZ")).toBe("Grandes coisas que ele fez");
    expect(normalizarNome("  a   casa   é sua ")).toBe("A casa é sua");
    expect(normalizarNome("mCDONALD")).toBe("Mcdonald");
  });

  it("mantém Deus com D maiúsculo em qualquer posição", () => {
    expect(normalizarNome("DEUS DE MILAGRES")).toBe("Deus de milagres");
    expect(normalizarNome("eu sei que meu deus vive")).toBe("Eu sei que meu Deus vive");
    expect(normalizarNome("filhos de deus")).toBe("Filhos de Deus");
  });

  it("mantém Jesus com J maiúsculo em qualquer posição", () => {
    expect(normalizarNome("JESUS É O CENTRO")).toBe("Jesus é o centro");
    expect(normalizarNome("o que jesus fez por mim")).toBe("O que Jesus fez por mim");
    expect(normalizarNome("deus enviou jesus")).toBe("Deus enviou Jesus");
  });

  it("não altera a palavra deuses", () => {
    expect(normalizarNome("OS DEUSES DESTE MUNDO")).toBe("Os deuses deste mundo");
  });
});
