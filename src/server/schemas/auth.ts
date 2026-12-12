import { z } from "zod";
import { emailDeTeste, MENSAGEM_EMAIL_REAL } from "@/lib/email";

const email = z.string().trim().toLowerCase().email().max(200);
// Cadastro/convite: exige e-mail real (recuperação de senha). Login e "esqueci a senha"
// continuam aceitando contas antigas com domínio de exemplo.
const emailConta = email.refine((e) => !emailDeTeste(e), { message: MENSAGEM_EMAIL_REAL });

// Login por e-mail, apelido ou telefone: o cliente pode mandar `identificador`
// (novo) ou `email` (legado, ex.: tela de setup), que vira o identificador.
export const loginSchema = z.object({
  identificador: z.string().trim().min(1).max(200).optional(),
  email: z.string().trim().max(200).optional(),
  senha: z.string().min(1).max(128),
})
  .refine((d) => !!(d.identificador || d.email), { message: "Informe seu e-mail, apelido ou telefone" })
  .transform((d) => ({ identificador: (d.identificador ?? d.email ?? "").trim(), senha: d.senha }));
export const conviteSchema = z.object({ email: emailConta, papelGlobal: z.enum(["ADMIN", "PASTOR", "LIDER_LOUVOR", "MEMBRO"]).default("MEMBRO") });
export const conviteAbertoSchema = z.object({
  dias: z.coerce.number().int().min(1).max(90).default(7),
});
export const aceitarConviteSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  apelido: z.string().trim().max(40).optional(),
  telefone: z.string().trim().max(30).optional(),
  senha: z.string().min(1).max(128),
});
export const aceitarConviteAbertoSchema = aceitarConviteSchema.extend({ email: emailConta });
export const esqueciSenhaSchema = z.object({ email });
export const reenviarConfirmacaoSchema = z.object({ email });
export const redefinirSenhaSchema = z.object({ token: z.string().min(10).max(200), senha: z.string().min(1).max(128) });
