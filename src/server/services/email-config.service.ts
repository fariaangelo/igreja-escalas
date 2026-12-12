import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { exigir, podeAdministrar, type Contexto } from "@/server/auth/permissoes";
import { cifrarSegredo, enviarEmail } from "@/server/mail/mailer";

// Senha em branco = manter a salva; null = limpar. Nunca devolvemos a senha.
const textoOpc = z.string().trim().max(255).nullable().optional();
const portaOpc = z.number().int().min(1).max(65535).nullable().optional();
const senhaOpc = z.string().trim().max(500).nullable().optional();

export const salvarEmailSchema = z.object({
  smtpHost: textoOpc,
  smtpPort: z.number().int().min(1).max(65535).default(587),
  smtpSecure: z.boolean().default(false),
  smtpUser: textoOpc,
  smtpPass: senhaOpc,
  smtpFrom: z.string().trim().max(200).nullable().optional()
    .refine((v) => !v || v.includes("@"), "Remetente inválido (precisa ter @)"),
});

type DadosEmail = z.infer<typeof salvarEmailSchema>;

function baseDe(d: DadosEmail) {
  return {
    smtpHost: d.smtpHost ?? null, smtpPort: d.smtpPort, smtpSecure: d.smtpSecure,
    smtpUser: d.smtpUser ?? null, smtpFrom: d.smtpFrom ?? null,
  };
}

export async function obterEmailConfig(ctx: Contexto) {
  exigir(podeAdministrar(ctx));
  const cfg = await prisma.emailConfig.findUnique({ where: { igrejaId: ctx.igrejaId } });
  return {
    smtpHost: cfg?.smtpHost ?? null, smtpPort: cfg?.smtpPort ?? 587, smtpSecure: cfg?.smtpSecure ?? false,
    smtpUser: cfg?.smtpUser ?? null, smtpFrom: cfg?.smtpFrom ?? null, temSmtpPass: !!cfg?.smtpPassEnc,
    configurado: !!cfg?.smtpHost,
  };
}

export async function salvarEmailConfig(ctx: Contexto, dados: unknown) {
  exigir(podeAdministrar(ctx));
  const d = salvarEmailSchema.parse(dados);
  const atual = await prisma.emailConfig.findUnique({ where: { igrejaId: ctx.igrejaId } });
  const senhas = (valor: string | null | undefined, encAtual: string | null | undefined) =>
    valor === undefined ? encAtual ?? null
      : valor === null || valor === "" ? null
        : cifrarSegredo(valor);
  const campos = {
    ...baseDe(d),
    smtpPassEnc: senhas(d.smtpPass, atual?.smtpPassEnc),
  };
  await prisma.emailConfig.upsert({
    where: { igrejaId: ctx.igrejaId },
    create: { igrejaId: ctx.igrejaId, ...campos },
    update: campos,
  });
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "email_config", entidadeId: ctx.igrejaId, acao: "salvar",
    detalhes: { smtpHost: campos.smtpHost, smtpPort: campos.smtpPort },
  });
  return obterEmailConfig(ctx);
}

export async function enviarEmailTeste(ctx: Contexto, paraBruto: string) {
  exigir(podeAdministrar(ctx));
  const para = paraBruto.trim().toLowerCase();
  if (!para.includes("@")) throw new HttpError(400, "Informe um e-mail válido para o teste.");
  const cfg = await prisma.emailConfig.findUnique({ where: { igrejaId: ctx.igrejaId } });
  if (!cfg?.smtpHost) throw new HttpError(400, "Configure o SMTP antes de enviar o teste (salve o formulário primeiro).");
  try {
    await enviarEmail({
      to: para,
      subject: "Teste de e-mail — Louvor & Escalas",
      text: "Este é um e-mail de teste da configuração de recuperação de senha do Louvor & Escalas. Se você recebeu, está tudo certo!\n",
    }, ctx.igrejaId);
  } catch (e) {
    throw new HttpError(502, `Não foi possível enviar: ${e instanceof Error ? e.message : "erro de conexão com o servidor SMTP"}`.slice(0, 300));
  }
  return { ok: true, para };
}
