import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { enviarEmail } from "@/server/mail/mailer";
import { criarLimitador } from "@/server/auth/rate-limit";
import { sha256Hex, tokenAleatorio } from "@/server/auth/tokens";
import { exigir, podeAdministrar, type Contexto } from "@/server/auth/permissoes";

// Link de confirmação de conta: prova que o e-mail informado existe e é da pessoa.
// Fica válido por 2 dias e serve uma vez; um novo pedido invalida o anterior.
const TTL_MS = 2 * 86_400_000;
const limiteReenvio = criarLimitador(3, 15 * 60_000); // 3 pedidos por e-mail+IP a cada 15 min

type Conta = { id: string; nome: string; email: string; igrejaId: string };

async function criarToken(usuarioId: string): Promise<{ token: string; expiraEm: Date }> {
  const token = tokenAleatorio();
  const expiraEm = new Date(Date.now() + TTL_MS);
  await prisma.$transaction([
    prisma.verificacaoEmail.deleteMany({ where: { usuarioId, usadoEm: null } }),
    prisma.verificacaoEmail.create({ data: { usuarioId, tokenHash: sha256Hex(token), expiraEm } }),
  ]);
  return { token, expiraEm };
}

// Devolve true quando o e-mail saiu; false quando o SMTP falhou (a conta continua
// criada e o admin pode reenviar ou confirmar manualmente depois).
export async function enviarConfirmacao(conta: Conta): Promise<boolean> {
  const { token, expiraEm } = await criarToken(conta.id);
  const link = `${env().APP_URL}/confirmar-email/${token}`;
  try {
    const resultado = await enviarEmail({
      to: conta.email,
      subject: "Confirme seu e-mail - Voluntia",
      text:
        `Olá, ${conta.nome}!\n\n` +
        `Para confirmar que este e-mail é seu e liberar seu acesso ao Voluntia, abra o link abaixo:\n${link}\n\n` +
        `O link vale até ${expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} e serve uma vez.\n` +
        `Se você não criou esta conta, ignore esta mensagem.\n`,
    }, conta.igrejaId);
    // Sem SMTP configurado, o e-mail só foi para o log: o admin precisa confirmar manualmente.
    return !resultado.simulado;
  } catch (e) {
    console.error("Falha ao enviar confirmação de e-mail:", e);
    return false;
  }
}

export async function confirmarEmail(token: string) {
  const v = await prisma.verificacaoEmail.findUnique({
    where: { tokenHash: sha256Hex(token) },
    include: { usuario: { select: { id: true, email: true, ativo: true } } },
  });
  if (!v) throw new HttpError(410, "Link de confirmação inválido. Peça um novo e-mail.");
  if (v.usadoEm) return { email: v.usuario.email, jaConfirmado: true };
  if (v.expiraEm < new Date()) throw new HttpError(410, "Este link de confirmação expirou. Peça um novo e-mail.");

  await prisma.$transaction(async (tx) => {
    const marcado = await tx.verificacaoEmail.updateMany({
      where: { id: v.id, usadoEm: null },
      data: { usadoEm: new Date() },
    });
    if (marcado.count !== 1) return; // outra aba/requisição confirmou antes
    await tx.usuario.update({ where: { id: v.usuarioId }, data: { emailVerificado: true, preCadastro: false } });
  });
  await registrarAuditoria({
    usuarioId: v.usuarioId, entidade: "usuario", entidadeId: v.usuarioId, acao: "email_confirmado", detalhes: {},
  });
  return { email: v.usuario.email, jaConfirmado: false };
}

// Público (tela de login): resposta sempre igual, para não revelar quais e-mails existem.
export async function reenviarConfirmacaoPublica(emailBruto: string, ip: string): Promise<void> {
  const email = emailBruto.trim().toLowerCase();
  const chave = `${email}|${ip}`;
  if (limiteReenvio.bloqueado(chave))
    throw new HttpError(429, "Muitos pedidos de confirmação. Aguarde alguns minutos e tente de novo.");
  limiteReenvio.registrarFalha(chave);

  const u = await prisma.usuario.findUnique({ where: { email } });
  if (u?.ativo && !u.emailVerificado) await enviarConfirmacao(u);
}

// Administração: reenviar para um membro específico (quando o e-mail não chegou).
export async function reenviarConfirmacaoMembro(ctx: Contexto, id: string): Promise<{ enviado: boolean }> {
  exigir(podeAdministrar(ctx));
  const alvo = await prisma.usuario.findFirst({
    where: { id, igrejaId: ctx.igrejaId },
    select: { id: true, nome: true, email: true, igrejaId: true, ativo: true, emailVerificado: true },
  });
  if (!alvo) throw new HttpError(404, "Membro não encontrado.");
  if (!alvo.ativo) throw new HttpError(400, "Ative o membro antes de reenviar a confirmação.");
  if (alvo.emailVerificado) throw new HttpError(400, "O e-mail deste membro já está confirmado.");
  const enviado = await enviarConfirmacao(alvo);
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "usuario", entidadeId: alvo.id, acao: "confirmacao_reenviada", detalhes: { enviado },
  });
  return { enviado };
}

// Administração: confirma manualmente (fallback quando não há SMTP configurado,
// ou quando o administrador tem certeza de que o e-mail é real).
export async function confirmarEmailMembro(ctx: Contexto, id: string): Promise<{ ok: true }> {
  exigir(podeAdministrar(ctx));
  const alterados = await prisma.usuario.updateMany({
    where: { id, igrejaId: ctx.igrejaId },
    data: { emailVerificado: true },
  });
  if (alterados.count !== 1) throw new HttpError(404, "Membro não encontrado.");
  await prisma.verificacaoEmail.updateMany({
    where: { usuarioId: id, usadoEm: null },
    data: { usadoEm: new Date() },
  });
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "usuario", entidadeId: id, acao: "email_confirmado_pelo_admin", detalhes: {},
  });
  return { ok: true };
}
