import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { enviarEmail } from "@/server/mail/mailer";
import { hashSenha, rejeitarSeVazada, validarSenha } from "@/server/auth/password";
import { sha256Hex, tokenAleatorio } from "@/server/auth/tokens";

// Sempre "funciona" para quem pede, para não revelar quais e-mails existem.
export async function solicitarReset(emailBruto: string): Promise<void> {
  const email = emailBruto.trim().toLowerCase();
  const u = await prisma.usuario.findUnique({ where: { email } });
  if (!u || !u.ativo) return;

  const token = tokenAleatorio();
  const expiraEm = new Date(Date.now() + env().RESET_TTL_MIN * 60_000);
  await prisma.$transaction([
    prisma.resetSenha.deleteMany({ where: { usuarioId: u.id, usadoEm: null } }),
    prisma.resetSenha.create({ data: { usuarioId: u.id, tokenHash: sha256Hex(token), expiraEm } }),
  ]);
  await enviarEmail({
    to: email,
    subject: "Redefinição de senha - Escala Igreja",
    text: `Para criar uma nova senha, acesse (válido por ${env().RESET_TTL_MIN} minutos, uso único):\n${env().APP_URL}/redefinir-senha?token=${token}\n\nSe não foi você, ignore este e-mail.\n`,
  }, u.igrejaId);
}

export async function redefinirSenha(token: string, senha: string): Promise<void> {
  const r = await prisma.resetSenha.findUnique({ where: { tokenHash: sha256Hex(token) }, include: { usuario: true } });
  if (!r || r.usadoEm || r.expiraEm < new Date()) throw new HttpError(410, "Link inválido ou expirado. Peça um novo.");
  const erro = validarSenha(senha, { email: r.usuario.email, nome: r.usuario.nome });
  if (erro) throw new HttpError(400, erro);
  await rejeitarSeVazada(senha);
  const senhaHash = await hashSenha(senha);

  await prisma.$transaction(async (tx) => {
    const marcado = await tx.resetSenha.updateMany({ where: { id: r.id, usadoEm: null }, data: { usadoEm: new Date() } });
    if (marcado.count !== 1) throw new HttpError(410, "Link inválido ou expirado. Peça um novo.");
    await tx.usuario.update({ where: { id: r.usuarioId }, data: { senhaHash, emailVerificado: true, preCadastro: false } });
    // Troca de senha derruba todas as sessões abertas.
    await tx.refreshToken.updateMany({ where: { usuarioId: r.usuarioId, revogadoEm: null }, data: { revogadoEm: new Date() } });
  });
  await registrarAuditoria({ usuarioId: r.usuarioId, entidade: "usuario", entidadeId: r.usuarioId, acao: "senha_redefinida" });
}
