import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { enviarEmail } from "@/server/mail/mailer";
import { exigir, podeAdministrar, type Contexto, type PapelGlobal } from "@/server/auth/permissoes";
import { hashSenha, validarSenha } from "@/server/auth/password";
import { normalizarApelido } from "@/server/services/usuario.service";
import { rejeitarSeVazada } from "@/server/auth/password";
import { sha256Hex, tokenAleatorio } from "@/server/auth/tokens";
import { exigirEmailReal } from "@/server/auth/email";
import { enviarConfirmacao } from "@/server/services/confirmacao-email.service";

// Convite por link (WhatsApp/e-mail): quem se cadastra entra sempre como MEMBRO.
// Promover a pastor/admin/líder e atribuir funções/grupos é depois, pelo administrador em Membros.
export async function criarConvite(ctx: Contexto, emailBruto: string, _papelSolicitado?: PapelGlobal) {
  const papelGlobal: PapelGlobal = "MEMBRO";
  void _papelSolicitado;
  exigir(podeAdministrar(ctx));
  const email = emailBruto.trim().toLowerCase();
  exigirEmailReal(email);
  if (await prisma.usuario.findUnique({ where: { email } })) {
    throw new HttpError(409, "Já existe um usuário com este e-mail.");
  }

  const token = tokenAleatorio();
  const expiraEm = new Date(Date.now() + env().CONVITE_TTL_DIAS * 86_400_000);
  const [, convite] = await prisma.$transaction([
    prisma.convite.deleteMany({ where: { igrejaId: ctx.igrejaId, email, usadoEm: null } }),
    prisma.convite.create({
      data: { igrejaId: ctx.igrejaId, email, papelGlobal, tokenHash: sha256Hex(token), expiraEm, criadoPorId: ctx.id },
    }),
  ]);

  const link = `${env().APP_URL}/convite/${token}`;
  await enviarEmail({
    to: email,
    subject: "Convite para o aplicativo Voluntia",
    text: `Você foi convidado para o aplicativo Voluntia.\n\nDefina sua senha neste link (válido até ${expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}):\n${link}\n`,
  }, ctx.igrejaId);
  await registrarAuditoria({ usuarioId: ctx.id, entidade: "convite", entidadeId: convite.id, acao: "criado", detalhes: { email, papelGlobal } });
  return { id: convite.id, email, expiraEm, link };
}

async function buscarConviteValido(token: string) {
  const c = await prisma.convite.findUnique({ where: { tokenHash: sha256Hex(token) } });
  if (!c) throw new HttpError(404, "Convite não encontrado.");
  if (c.usadoEm) throw new HttpError(410, "Este convite já foi utilizado.");
  if (c.expiraEm < new Date()) throw new HttpError(410, "Este convite expirou. Peça um novo ao administrador.");
  return c;
}

export async function consultarConvite(token: string) {
  const c = await buscarConviteValido(token);
  return { email: c.email, expiraEm: c.expiraEm };
}

export async function aceitarConvite(token: string, d: { nome: string; apelido?: string; telefone?: string; senha: string }) {
  const c = await buscarConviteValido(token);
  exigirEmailReal(c.email); // convites antigos com e-mail de teste não criam conta
  const erroSenha = validarSenha(d.senha, { email: c.email, nome: d.nome });
  if (erroSenha) throw new HttpError(400, erroSenha);
  await rejeitarSeVazada(d.senha);
  const apelido = normalizarApelido(d.apelido);
  if (apelido && await prisma.usuario.findFirst({ where: { igrejaId: c.igrejaId, apelido }, select: { id: true } }))
    throw new HttpError(409, "Este apelido já está em uso. Escolha outro.");
  const senhaHash = await hashSenha(d.senha);

  let assumiuPreCadastro = false;
  const usuario = await prisma.$transaction(async (tx) => {
    const marcado = await tx.convite.updateMany({ where: { id: c.id, usadoEm: null }, data: { usadoEm: new Date() } });
    if (marcado.count !== 1) throw new HttpError(410, "Este convite já foi utilizado.");
    if (await tx.usuario.findUnique({ where: { email: c.email } })) throw new HttpError(409, "Já existe um usuário com este e-mail.");
    // Pré-cadastro de mesmo nome nesta igreja? A pessoa assume aquele registro
    // (mantém papel, funções, grupos e escalas já lançadas) em vez de duplicar.
    const pre = await tx.usuario.findFirst({
      where: { igrejaId: c.igrejaId, preCadastro: true, nome: { equals: d.nome.trim(), mode: "insensitive" } },
      orderBy: { criadoEm: "asc" },
      select: { id: true, apelido: true, telefone: true },
    });
    if (pre) {
      assumiuPreCadastro = true;
      return tx.usuario.update({
        where: { id: pre.id },
        data: {
          nome: d.nome,
          email: c.email,
          apelido: apelido ?? pre.apelido,
          telefone: d.telefone?.replace(/\D/g, "") || pre.telefone,
          senhaHash,
          emailVerificado: false,
          preCadastro: false,
          ativo: true,
        },
      });
    }
    return tx.usuario.create({
      data: {
        igrejaId: c.igrejaId,
        nome: d.nome,
        email: c.email,
        apelido,
        telefone: d.telefone?.replace(/\D/g, "") || null,
        senhaHash,
        papelGlobal: c.papelGlobal,
        // O link pode ter sido enviado por WhatsApp; a confirmação no e-mail prova que ele existe.
        emailVerificado: false,
      },
    });
  });
  await registrarAuditoria({
    usuarioId: usuario.id, entidade: "usuario", entidadeId: usuario.id, acao: "criado_por_convite",
    detalhes: { assumiuPreCadastro },
  });
  const confirmacaoEnviada = await enviarConfirmacao(usuario);
  return { usuario, confirmacaoEnviada };
}
