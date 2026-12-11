import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { hashSenha, validarSenha, verificarSenha } from "@/server/auth/password";
import { registrarAuditoria } from "@/server/audit";
import { assinarAcesso, sha256Hex, tokenAleatorio } from "@/server/auth/tokens";
import { criarLimitador } from "@/server/auth/rate-limit";

const JANELA = 15 * 60_000;
const limitePorConta = criarLimitador(5, JANELA); // 5 falhas por e-mail+IP
const limitePorIp = criarLimitador(30, JANELA); // 30 falhas por IP

// Hash falso para gastar o mesmo tempo quando o e-mail não existe (evita revelar contas).
let hashFalso: Promise<string> | undefined;
const obterHashFalso = () => (hashFalso ??= hashSenha("senha-falsa-para-tempo-constante"));

type UsuarioSessao = {
  id: string; nome: string; email: string; apelido: string | null; telefone: string | null;
  papelGlobal: "ADMIN" | "PASTOR" | "MEMBRO"; deveTrocarSenha: boolean;
};

export async function emitirSessao(u: { id: string; papelGlobal: string }, familiaId: string = randomUUID()) {
  const refresh = tokenAleatorio();
  await prisma.refreshToken.create({
    data: {
      usuarioId: u.id,
      tokenHash: sha256Hex(refresh),
      familiaId,
      expiraEm: new Date(Date.now() + env().REFRESH_TOKEN_TTL_DAYS * 86_400_000),
    },
  });
  const access = await assinarAcesso(u.id, u.papelGlobal);
  return { access, refresh };
}

// Login por e-mail, apelido ou telefone (nessa ordem de prioridade).
async function buscarPorIdentificador(identificador: string) {
  if (identificador.includes("@"))
    return prisma.usuario.findUnique({ where: { email: identificador } });
  const porApelido = await prisma.usuario.findFirst({
    where: { apelido: identificador }, orderBy: { criadoEm: "asc" },
  });
  if (porApelido) return porApelido;
  const tel = identificador.replace(/\D/g, "");
  if (tel.length >= 10)
    return prisma.usuario.findFirst({ where: { telefone: tel }, orderBy: { criadoEm: "asc" } });
  return null;
}

export async function login(identificadorBruto: string, senha: string, ip: string) {
  const identificador = identificadorBruto.trim().toLowerCase().replace(/^@/, "");
  const chave = `${identificador}|${ip}`;
  if (limitePorConta.bloqueado(chave) || limitePorIp.bloqueado(ip)) {
    throw new HttpError(429, "Muitas tentativas. Tente novamente em alguns minutos.");
  }

  const u = await buscarPorIdentificador(identificador);
  let ok = false;
  if (u?.senhaHash && u.ativo) ok = await verificarSenha(u.senhaHash, senha);
  else await verificarSenha(await obterHashFalso(), senha);

  if (!u || !ok) {
    limitePorConta.registrarFalha(chave);
    limitePorIp.registrarFalha(ip);
    throw new HttpError(401, "E-mail, apelido/telefone ou senha incorretos.");
  }

  limitePorConta.limpar(chave);
  await prisma.usuario.update({ where: { id: u.id }, data: { ultimoLogin: new Date() } });
  const sessao = await emitirSessao(u);
  const usuario: UsuarioSessao = {
    id: u.id, nome: u.nome, email: u.email, apelido: u.apelido, telefone: u.telefone,
    papelGlobal: u.papelGlobal, deveTrocarSenha: u.deveTrocarSenha,
  };
  return { usuario, ...sessao };
}

// Troca de senha após o primeiro login com senha temporária (ou troca voluntária):
// exige a senha atual, limpa a obrigatoriedade, revoga as sessões antigas e emite uma nova.
export async function trocarSenha(ctx: { id: string }, senhaAtual: string, novaSenha: string) {
  const u = await prisma.usuario.findUnique({ where: { id: ctx.id } });
  if (!u || !u.ativo) throw new HttpError(401, "Sessão inválida.");
  if (!u.senhaHash || !(await verificarSenha(u.senhaHash, senhaAtual)))
    throw new HttpError(400, "A senha atual não confere.");
  if (novaSenha === senhaAtual)
    throw new HttpError(400, "A nova senha precisa ser diferente da atual.");
  const erroSenha = validarSenha(novaSenha, { email: u.email, nome: u.nome });
  if (erroSenha) throw new HttpError(400, erroSenha);
  const senhaHash = await hashSenha(novaSenha);
  await prisma.usuario.update({ where: { id: u.id }, data: { senhaHash, deveTrocarSenha: false } });
  await prisma.refreshToken.deleteMany({ where: { usuarioId: u.id } });
  const sessao = await emitirSessao(u);
  await registrarAuditoria({ usuarioId: u.id, entidade: "usuario", entidadeId: u.id, acao: "trocar_senha" });
  return { usuario: { id: u.id, nome: u.nome, email: u.email, apelido: u.apelido, telefone: u.telefone, papelGlobal: u.papelGlobal, deveTrocarSenha: false } as UsuarioSessao, ...sessao };
}

// Rotação: cada refresh só vale uma vez. Reuso de um token já usado revoga a família inteira.
export async function renovar(refreshToken: string) {
  const rt = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256Hex(refreshToken) },
    include: { usuario: true },
  });
  if (!rt) throw new HttpError(401, "Sessão inválida.");
  if (rt.revogadoEm) {
    await prisma.refreshToken.updateMany({
      where: { familiaId: rt.familiaId, revogadoEm: null },
      data: { revogadoEm: new Date() },
    });
    throw new HttpError(401, "Sessão inválida.");
  }
  if (rt.expiraEm < new Date() || !rt.usuario.ativo) throw new HttpError(401, "Sessão expirada.");

  const r = await prisma.refreshToken.updateMany({
    where: { id: rt.id, revogadoEm: null },
    data: { revogadoEm: new Date() },
  });
  if (r.count !== 1) throw new HttpError(401, "Sessão inválida.");
  return emitirSessao(rt.usuario, rt.familiaId);
}

export async function sair(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) return;
  const rt = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256Hex(refreshToken) } });
  if (!rt) return;
  await prisma.refreshToken.updateMany({
    where: { familiaId: rt.familiaId, revogadoEm: null },
    data: { revogadoEm: new Date() },
  });
}
