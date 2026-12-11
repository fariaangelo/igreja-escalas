import { beforeAll, describe, expect, it } from "vitest";
import { hashSenha, validarSenha, verificarSenha } from "@/server/auth/password";
import { assinarAcesso, sha256Hex, tokenAleatorio, verificarAcesso } from "@/server/auth/tokens";
import { criarLimitador } from "@/server/auth/rate-limit";

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://x";
  process.env.JWT_ACCESS_SECRET = "x".repeat(48);
});

describe("política de senha", () => {
  it("rejeita curta, comum, repetida e igual ao e-mail", () => {
    expect(validarSenha("abc123")).toMatch(/mínimo 8/);
    expect(validarSenha("12345678")).toMatch(/comum/);
    expect(validarSenha("Senha123")).toMatch(/comum/);
    expect(validarSenha("aaaaaaaaa")).toMatch(/repetido/);
    expect(validarSenha("fulano@igreja.com", { email: "fulano@igreja.com" })).toMatch(/e-mail/);
  });
  it("aceita senha razoável", () => {
    expect(validarSenha("Louvor-na-Sexta-42")).toBeNull();
  });
  it("Argon2id: hash confere só com a senha certa", async () => {
    const h = await hashSenha("Louvor-na-Sexta-42");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(await verificarSenha(h, "Louvor-na-Sexta-42")).toBe(true);
    expect(await verificarSenha(h, "outra-senha-qualquer")).toBe(false);
  });
});

describe("tokens", () => {
  it("hash é determinístico e tokens aleatórios são únicos", () => {
    expect(sha256Hex("a")).toBe(sha256Hex("a"));
    expect(tokenAleatorio()).not.toBe(tokenAleatorio());
  });
  it("JWT de acesso assina e verifica; adulterado é rejeitado", async () => {
    const t = await assinarAcesso("u1", "ADMIN");
    expect(await verificarAcesso(t)).toMatchObject({ sub: "u1", pap: "ADMIN" });
    expect(await verificarAcesso(t.slice(0, -2) + "xx")).toBeNull();
    expect(await verificarAcesso("lixo")).toBeNull();
  });
});

describe("limite de tentativas de login", () => {
  it("bloqueia após o máximo e libera depois da janela", () => {
    const l = criarLimitador(3, 1000);
    const t0 = 10_000;
    for (let i = 0; i < 3; i++) l.registrarFalha("k", t0);
    expect(l.bloqueado("k", t0 + 1)).toBe(true);
    expect(l.bloqueado("k", t0 + 1001)).toBe(false);
  });
  it("sucesso limpa o contador", () => {
    const l = criarLimitador(2, 1000);
    l.registrarFalha("k", 0);
    l.limpar("k");
    l.registrarFalha("k", 1);
    expect(l.bloqueado("k", 2)).toBe(false);
  });
});
