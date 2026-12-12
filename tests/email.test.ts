import { describe, expect, it } from "vitest";
import { emailDeTeste } from "@/lib/email";

describe("e-mail de cadastro", () => {
  it("recusa domínios de exemplo/teste (não servem para recuperar a senha)", () => {
    for (const e of [
      "admin@exemplo.com", "maria@exemplo.com.br", "x@example.com", "x@test.com",
      "x@teste.com.br", "x@foo.test", "x@foo.example", "x@foo.invalid", "x@foo.local",
      "x@teste.igreja.com",
    ]) expect(emailDeTeste(e), e).toBe(true);
  });

  it("aceita e-mails reais comuns", () => {
    for (const e of [
      "maria@gmail.com", "joao@igreja.com.br", "contato@amaodedeus.com.br",
      "lucas.silva@outlook.com", "x@example.com.br.evil.com",
    ]) expect(emailDeTeste(e), e).toBe(false);
  });

  it("ignora maiúsculas/espaços e não confunde texto sem @", () => {
    expect(emailDeTeste("  ADMIN@EXEMPLO.COM ")).toBe(true);
    expect(emailDeTeste("admin.exemplo.com")).toBe(false);
  });
});
