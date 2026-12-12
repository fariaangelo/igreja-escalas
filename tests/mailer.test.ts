import { beforeAll, describe, expect, it, vi } from "vitest";
import { enviarEmail } from "@/server/mail/mailer";

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://x";
  process.env.JWT_ACCESS_SECRET = "x".repeat(48);
  delete process.env.SMTP_HOST;
});

describe("envio de e-mail", () => {
  it("sem SMTP configurado, registra no log e informa que foi simulado", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const resultado = await enviarEmail({ to: "membro@gmail.com", subject: "Confirmação", text: "Link" });
    expect(resultado).toEqual({ simulado: true });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
