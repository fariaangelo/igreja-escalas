import { expect, it } from "vitest";
import { gerarSenhaTemporaria } from "@/server/auth/password";

it("senha temporária: 12 caracteres, sem 0/O/1/l/I, com maiúscula, minúscula e dígito", () => {
  for (let i = 0; i < 50; i++) {
    const s = gerarSenhaTemporaria();
    expect(s).toHaveLength(12);
    expect(s).not.toMatch(/[01OIl]/);
    expect(s).toMatch(/[A-Z]/);
    expect(s).toMatch(/[a-z]/);
    expect(s).toMatch(/\d/);
  }
});
