import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET deve ter ao menos 32 caracteres"),
  // Chave da criptografia dos segredos (senhas SMTP/IMAP/POP e TOTP). Separada do JWT:
  // rotacionar o JWT não pode invalidar as senhas de e-mail salvas.
  EMAIL_ENC_KEY: z.string().optional(),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CONVITE_TTL_DIAS: z.coerce.number().int().positive().default(7),
  RESET_TTL_MIN: z.coerce.number().int().positive().default(45),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  NODE_ENV: z.string().default("development"),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

// Leitura preguiçosa: não quebra o build; valida na primeira vez que for usada.
export function env(): Env {
  return (cached ??= schema.parse(process.env));
}
