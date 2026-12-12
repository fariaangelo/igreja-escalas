import { describe, expect, it } from "vitest";
import { base32Codificar, base32Decodificar, verificarTotp } from "@/server/auth/totp";
import { cifrarSegredo, descifrarSegredo } from "@/server/mail/mailer";

describe("TOTP", () => {
  // Segredo ASCII "12345678901234567890" (vetor do RFC 4226/6238)
  const segredo = base32Codificar(Buffer.from("12345678901234567890"));

  it("base32 ida e volta", () => {
    expect(base32Decodificar(segredo).toString()).toBe("12345678901234567890");
    expect(segredo).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });

  it("vetor RFC: tempo 59s gera 287082 (e aceita ±1 passo de 30s)", () => {
    expect(verificarTotp(segredo, "287082", 59_000)).toBe(true);
    expect(verificarTotp(segredo, "287082", 0)).toBe(true); // passo anterior (contador -1)
    expect(verificarTotp(segredo, "000000", 59_000)).toBe(false);
    expect(verificarTotp(segredo, "28708", 59_000)).toBe(false); // 5 dígitos não vale
  });
});

describe("criptografia de segredos (e-mail/MFA)", () => {
  it("cifrar/descifrar volta o texto e rejeita adulteração", () => {
    const enc = cifrarSegredo("segredo-de-teste-123");
    expect(enc).not.toContain("segredo-de-teste-123");
    expect(descifrarSegredo(enc)).toBe("segredo-de-teste-123");
    expect(descifrarSegredo(enc.slice(0, -4) + "AAAA")).toBeUndefined();
    expect(descifrarSegredo(null)).toBeUndefined();
    expect(descifrarSegredo("lixo-qualquer")).toBeUndefined();
  });
});
