import nodemailer from "nodemailer";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

// Senhas da conta de e-mail e o segredo TOTP ficam criptografados no banco
// (AES-256-GCM, chave própria EMAIL_ENC_KEY; sem ela, deriva do JWT_ACCESS_SECRET
// por compatibilidade). Formato: v1.<iv>.<tag>.<ciphertext> (base64).
function chaveCriptografia(): Buffer {
  const e = env();
  return createHash("sha256").update(e.EMAIL_ENC_KEY || e.JWT_ACCESS_SECRET).digest();
}

export function cifrarSegredo(texto: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chaveCriptografia(), iv);
  const cifrado = Buffer.concat([cipher.update(texto, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64")}.${cipher.getAuthTag().toString("base64")}.${cifrado.toString("base64")}`;
}

export function descifrarSegredo(enc: string | null | undefined): string | undefined {
  if (!enc) return undefined;
  try {
    const [versao, ivB64, tagB64, dadosB64] = enc.split(".");
    if (versao !== "v1" || !ivB64 || !tagB64 || !dadosB64) return undefined;
    const decipher = createDecipheriv("aes-256-gcm", chaveCriptografia(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dadosB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return undefined; // chave trocada/segredo corrompido: melhor falhar no envio do que vazar
  }
}

// Ordem de configuração do envio: tela de Configurações (banco, por igreja)
// primeiro; variáveis SMTP_* do ambiente como reserva. Sem SMTP dos dois lados,
// o e-mail é apenas impresso no log (útil em desenvolvimento) e o retorno
// informa `simulado: true` para quem precisa saber se a mensagem realmente saiu.
export async function enviarEmail(m: Email, igrejaId?: string): Promise<{ simulado: boolean }> {
  const e = env();
  let host: string | undefined, port = 587, secure = false;
  let user: string | undefined, pass: string | undefined, from: string | undefined;

  if (igrejaId) {
    const cfg = await prisma.emailConfig.findUnique({ where: { igrejaId } }).catch(() => null);
    if (cfg?.smtpHost) {
      host = cfg.smtpHost;
      port = cfg.smtpPort;
      secure = cfg.smtpSecure || port === 465;
      user = cfg.smtpUser ?? undefined;
      pass = descifrarSegredo(cfg.smtpPassEnc);
      from = cfg.smtpFrom ?? cfg.smtpUser ?? undefined;
    }
  }
  if (!host && e.SMTP_HOST) {
    host = e.SMTP_HOST; port = e.SMTP_PORT; secure = port === 465;
    user = e.SMTP_USER; pass = e.SMTP_PASS; from = e.SMTP_FROM ?? e.SMTP_USER;
  }

  if (!host) {
    console.log(`\n[e-mail simulado] para: ${m.to}\nassunto: ${m.subject}\n${m.text}\n`);
    return { simulado: true };
  }
  const transporte = nodemailer.createTransport({
    host, port, secure, requireTLS: !secure,
    auth: user ? { user, pass } : undefined,
  });
  await transporte.sendMail({ from, ...m });
  return { simulado: false };
}
