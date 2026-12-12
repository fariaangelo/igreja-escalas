import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { exigir, podeAdministrar, type Contexto } from "@/server/auth/permissoes";
import { hashSenha, validarSenha, rejeitarSeVazada } from "@/server/auth/password";
import { normalizarApelido } from "@/server/services/usuario.service";
import { sha256Hex, tokenAleatorio } from "@/server/auth/tokens";
import { exigirEmailReal } from "@/server/auth/email";
import { enviarConfirmacao } from "@/server/services/confirmacao-email.service";

// Convite aberto (link único para grupo/WhatsApp): várias pessoas se cadastram
// com o mesmo link até ele expirar ou ser revogado. Todas entram como MEMBRO;
// a administração ajusta funções, grupos e papel depois.
const MAX_DIAS = 90;

export async function criarConviteAberto(ctx: Contexto, diasSolicitados?: number) {
  exigir(podeAdministrar(ctx));
  const dias = Math.min(MAX_DIAS, Math.max(1, Math.trunc(diasSolicitados ?? env().CONVITE_TTL_DIAS)));
  const token = tokenAleatorio();
  const expiraEm = new Date(Date.now() + dias * 86_400_000);

  const [, convite] = await prisma.$transaction([
    // Um link aberto ativo por vez: gerar outro encerra o anterior.
    prisma.conviteAberto.updateMany({
      where: { igrejaId: ctx.igrejaId, revogadoEm: null, expiraEm: { gt: new Date() } },
      data: { revogadoEm: new Date() },
    }),
    prisma.conviteAberto.create({
      data: { igrejaId: ctx.igrejaId, tokenHash: sha256Hex(token), expiraEm, criadoPorId: ctx.id },
    }),
  ]);

  const link = `${env().APP_URL}/convite-aberto/${token}`;
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "convite_aberto", entidadeId: convite.id, acao: "criado",
    detalhes: { dias, expiraEm },
  });
  return { id: convite.id, dias, expiraEm, link };
}

// Links abertos ainda válidos (o link em si só é exibido na criação, pois o token é guardado em hash).
export async function listarConvitesAbertos(ctx: Contexto) {
  exigir(podeAdministrar(ctx));
  return prisma.conviteAberto.findMany({
    where: { igrejaId: ctx.igrejaId, revogadoEm: null, expiraEm: { gt: new Date() } },
    orderBy: { criadoEm: "desc" },
    select: { id: true, criadoEm: true, expiraEm: true, usos: true },
  });
}

export async function revogarConviteAberto(ctx: Contexto, id: string) {
  exigir(podeAdministrar(ctx));
  const alterados = await prisma.conviteAberto.updateMany({
    where: { id, igrejaId: ctx.igrejaId, revogadoEm: null },
    data: { revogadoEm: new Date() },
  });
  if (alterados.count !== 1) throw new HttpError(404, "Link de convite não encontrado ou já encerrado.");
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "convite_aberto", entidadeId: id, acao: "revogado", detalhes: {},
  });
  return { ok: true };
}

async function buscarConviteAbertoValido(token: string) {
  const c = await prisma.conviteAberto.findUnique({
    where: { tokenHash: sha256Hex(token) },
    include: { igreja: { select: { nome: true } } },
  });
  if (!c) throw new HttpError(404, "Convite não encontrado.");
  if (c.revogadoEm) throw new HttpError(410, "Este link de convite foi encerrado pela administração.");
  if (c.expiraEm < new Date()) throw new HttpError(410, "Este link de convite expirou. Peça um novo à administração.");
  return c;
}

export async function consultarConviteAberto(token: string) {
  const c = await buscarConviteAbertoValido(token);
  return { igrejaNome: c.igreja.nome, expiraEm: c.expiraEm };
}

export async function aceitarConviteAberto(
  token: string,
  d: { nome: string; email: string; apelido?: string; telefone?: string; senha: string },
) {
  const c = await buscarConviteAbertoValido(token);
  const email = d.email.trim().toLowerCase();
  exigirEmailReal(email);
  const erroSenha = validarSenha(d.senha, { email, nome: d.nome });
  if (erroSenha) throw new HttpError(400, erroSenha);
  await rejeitarSeVazada(d.senha);

  const apelido = normalizarApelido(d.apelido);
  if (apelido && await prisma.usuario.findFirst({ where: { igrejaId: c.igrejaId, apelido }, select: { id: true } }))
    throw new HttpError(409, "Este apelido já está em uso. Escolha outro.");

  const senhaHash = await hashSenha(d.senha);

  let assumiuPreCadastro = false;
  const usuario = await prisma.$transaction(async (tx) => {
    // Confere de novo dentro da transação: o link pode ter sido revogado/ter expirado
    // enquanto a pessoa preenchia o formulário.
    const usado = await tx.conviteAberto.updateMany({
      where: { id: c.id, revogadoEm: null, expiraEm: { gt: new Date() } },
      data: { usos: { increment: 1 } },
    });
    if (usado.count !== 1) throw new HttpError(410, "Este link de convite não está mais disponível.");
    if (await tx.usuario.findUnique({ where: { email } }))
      throw new HttpError(409, "Já existe uma conta com este e-mail. Entre ou recupere a senha.");
    // Pré-cadastro de mesmo nome nesta igreja? Assume aquele registro (mantém
    // papel, funções, grupos e escalas) em vez de criar um usuário duplicado.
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
          email,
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
        email,
        apelido,
        telefone: d.telefone?.replace(/\D/g, "") || null,
        senhaHash,
        papelGlobal: "MEMBRO",
        emailVerificado: false, // o link é compartilhável; a confirmação prova o e-mail
      },
    });
  });

  await registrarAuditoria({
    usuarioId: usuario.id, entidade: "usuario", entidadeId: usuario.id, acao: "criado_por_convite_aberto",
    detalhes: { conviteAbertoId: c.id, assumiuPreCadastro },
  });
  const confirmacaoEnviada = await enviarConfirmacao(usuario);
  return { usuario, confirmacaoEnviada };
}
