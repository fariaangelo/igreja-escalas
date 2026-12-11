import nodemailer from "nodemailer";
import { env } from "@/lib/env";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

// Sem SMTP_HOST configurado, o e-mail é apenas impresso no log (útil em desenvolvimento).
export async function enviarEmail(m: Email): Promise<void> {
  const e = env();
  if (!e.SMTP_HOST) {
    console.log(`\n[e-mail simulado] para: ${m.to}\nassunto: ${m.subject}\n${m.text}\n`);
    return;
  }
  const transporte = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : undefined,
  });
  await transporte.sendMail({ from: e.SMTP_FROM ?? e.SMTP_USER, ...m });
}
