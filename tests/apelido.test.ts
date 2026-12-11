import { describe, expect, it } from "vitest";
import { normalizarApelido } from "@/server/services/usuario.service";

describe("normalizarApelido", () => {
  it("remove @, baixa a caixa e aceita ponto/hífen/underline", () => {
    expect(normalizarApelido("@Maria.Silva-1")).toBe("maria.silva-1");
    expect(normalizarApelido("  JOAO_2 ")).toBe("joao_2");
  });

  it("vazio vira null (sem apelido)", () => {
    expect(normalizarApelido("")).toBeNull();
    expect(normalizarApelido(" @ ")).toBeNull();
    expect(normalizarApelido(undefined)).toBeNull();
    expect(normalizarApelido(null)).toBeNull();
  });

  it("rejeita curto demais, espaço e acento", () => {
    expect(() => normalizarApelido("ab")).toThrow(/Apelido inválido/);
    expect(() => normalizarApelido("com espaco")).toThrow(/Apelido inválido/);
    expect(() => normalizarApelido("joão")).toThrow(/Apelido inválido/);
  });
});
