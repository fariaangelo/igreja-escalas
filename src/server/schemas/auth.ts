import { z } from "zod";

const email = z.string().trim().toLowerCase().email().max(200);

// Login por e-mail, apelido ou telefone: o cliente pode mandar `identificador`
// (novo) ou `email` (legado, ex.: tela de setup), que vira o identificador.
export const loginSchema = z.object({
  identificador: z.string().trim().min(1).max(200).optional(),
  email: z.string().trim().max(200).optional(),
  senha: z.string().min(1).max(128),
})
  .refine((d) => !!(d.identificador || d.email), { message: "Informe seu e-mail, apelido ou telefone" })
  .transform((d) => ({ identificador: (d.identificador ?? d.email ?? "").trim(), senha: d.senha }));
export const conviteSchema = z.object({ email, papelGlobal: z.enum(["ADMIN", "PASTOR", "LIDER_LOUVOR", "MEMBRO"]).default("MEMBRO") });
export const aceitarConviteSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  apelido: z.string().trim().max(40).optional(),
  telefone: z.string().trim().max(30).optional(),
  senha: z.string().min(1).max(128),
});
export const esqueciSenhaSchema = z.object({ email });
export const redefinirSenhaSchema = z.object({ token: z.string().min(10).max(200), senha: z.string().min(1).max(128) });
