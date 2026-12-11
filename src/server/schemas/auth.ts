import { z } from "zod";

const email = z.string().trim().toLowerCase().email().max(200);

export const loginSchema = z.object({ email, senha: z.string().min(1).max(128) });
export const conviteSchema = z.object({ email, papelGlobal: z.enum(["ADMIN", "PASTOR", "MEMBRO"]).default("MEMBRO") });
export const aceitarConviteSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  telefone: z.string().trim().max(30).optional(),
  senha: z.string().min(1).max(128),
});
export const esqueciSenhaSchema = z.object({ email });
export const redefinirSenhaSchema = z.object({ token: z.string().min(10).max(200), senha: z.string().min(1).max(128) });
