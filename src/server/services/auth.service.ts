import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { hashSenha, rejeitarSeVazada, validarSenha, verificarSenha } from "@/server/auth/password";
import { registrarAuditoria } from "@/server/audit";
import { assinarAcesso, assinarDesafioMfa, sha256Hex, tokenAleatorio, verificarDesafioMfa } from "@/server/auth/tokens";
import { gerarSegredoTotp, urlOtpauth, verificarTotp } from "@/server/auth/totp";
import { cifrarSegredo, descifrarSegredo } from "@/server/mail/mailer";
import { exigir, ehGestorOuPastor, type Contexto } from "@/server/auth/permissoes";
import { criarLimitador } from "@/server/auth/rate-limit";

const JANELA = 15 * 60_000;
const limitePorConta = criarLimitador(5, JANELA); // 5 falhas por e-mail+IP
const limitePorIp = criarLimitador(30, JANELA); // 30 falhas por IP
const limiteMfa = criarLimitador(5, JANELA); // 5 códigos errados por usuário+IP

// Hash falso para gastar o mesmo tempo quando o e-mail não existe (evita revelar contas).
let hashFalso: Promise<string> | undefined;
const obterHashFalso = () => (hashFalso ??= hashSenha("senha-falsa-para-tempo-constante"));

type UsuarioSessao = {
  id: string; nome: string; email: string; apelido: string | null; telefone: string | null;
  papelGlobal: "ADMIN" | "PASTOR" | "LIDER_LOUVOR" | "MEMBRO"; deveTrocarSenha: boolean;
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
    await registrarAuditoria({
      usuarioId: u?.id ?? null, entidade: "auth", entidadeId: u?.id ?? "desconhecido",
      acao: "login_falhou", detalhes: { identificador, ip },
    }).catch(() => {});
    throw new HttpError(401, "E-mail, apelido/telefone ou senha incorretos.");
  }

  // A conta só é liberada depois que a pessoa confirma o e-mail (prova que ele existe).
  if (!u.emailVerificado) {
    limitePorConta.limpar(chave);
    throw new HttpError(
      403,
      "Confirme seu e-mail para entrar. Enviamos um link de confirmação no cadastro — abra-o ou peça para reenviar.",
      "EMAIL_NAO_CONFIRMADO",
    );
  }

  // Gestor com MFA ativo: senha confere, mas a sessão só sai após o código.
  if (u.totpAtivo && u.totpSecretEnc) {
    const usuario: UsuarioSessao = {
      id: u.id, nome: u.nome, email: u.email, apelido: u.apelido, telefone: u.telefone,
      papelGlobal: u.papelGlobal, deveTrocarSenha: u.deveTrocarSenha,
    };
    return { usuario, mfaRequired: true as const, mfaToken: await assinarDesafioMfa(u.id) };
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
  await rejeitarSeVazada(novaSenha);
  const senhaHash = await hashSenha(novaSenha);
  await prisma.usuario.update({ where: { id: u.id }, data: { senhaHash, deveTrocarSenha: false } });
  await prisma.refreshToken.deleteMany({ where: { usuarioId: u.id } });
  const sessao = await emitirSessao(u);
  await registrarAuditoria({ usuarioId: u.id, entidade: "usuario", entidadeId: u.id, acao: "trocar_senha" });
  return { usuario: { id: u.id, nome: u.nome, email: u.email, apelido: u.apelido, telefone: u.telefone, papelGlobal: u.papelGlobal, deveTrocarSenha: false } as UsuarioSessao, ...sessao };
}

// ---------- MFA (TOTP) para gestores ----------
const sessaoDe = (u: { id: string; nome: string; email: string; apelido: string | null; telefone: string | null; papelGlobal: "ADMIN" | "PASTOR" | "LIDER_LOUVOR" | "MEMBRO"; deveTrocarSenha: boolean }): UsuarioSessao => ({
  id: u.id, nome: u.nome, email: u.email, apelido: u.apelido, telefone: u.telefone,
  papelGlobal: u.papelGlobal, deveTrocarSenha: u.deveTrocarSenha,
});

function hashesRecuperacao(json: string | null | undefined): string[] {
  try { const v = JSON.parse(json ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; }
  catch { return []; }
}

function conferirCodigo(u: { totpSecretEnc: string | null; totpRecoveryHashes: string | null }, codigoBruto: string) {
  const segredo = descifrarSegredo(u.totpSecretEnc);
  if (segredo && verificarTotp(segredo, codigoBruto)) return { ok: true, recuperacaoHash: null as string | null };
  const normalizado = codigoBruto.replace(/[\s-]/g, "").toUpperCase();
  const hash = sha256Hex(normalizado);
  const restantes = hashesRecuperacao(u.totpRecoveryHashes);
  return restantes.includes(hash)
    ? { ok: true, recuperacaoHash: hash }
    : { ok: false, recuperacaoHash: null as string | null };
}

export async function verificarMfa(mfaToken: string, codigo: string, ip: string) {
  const usuarioId = await verificarDesafioMfa(mfaToken);
  if (!usuarioId) throw new HttpError(401, "Etapa de verificação expirada. Faça login novamente.");
  const chave = `${usuarioId}|${ip}`;
  if (limiteMfa.bloqueado(chave)) throw new HttpError(429, "Muitas tentativas. Faça login novamente em alguns minutos.");
  const u = await prisma.usuario.findUnique({ where: { id: usuarioId } });
  if (!u?.totpAtivo || !u.totpSecretEnc) throw new HttpError(401, "Verificação em duas etapas não está ativa.");
  const conferido = conferirCodigo(u, codigo);
  if (!conferido.ok) {
    limiteMfa.registrarFalha(chave);
    await registrarAuditoria({ usuarioId: u.id, entidade: "auth", entidadeId: u.id, acao: "mfa_falhou", detalhes: { ip } }).catch(() => {});
    throw new HttpError(401, "Código inválido.");
  }
  limiteMfa.limpar(chave);
  if (conferido.recuperacaoHash) {
    const restantes = hashesRecuperacao(u.totpRecoveryHashes).filter((h) => h !== conferido.recuperacaoHash);
    await prisma.usuario.update({ where: { id: u.id }, data: { totpRecoveryHashes: JSON.stringify(restantes) } });
  }
  await prisma.usuario.update({ where: { id: u.id }, data: { ultimoLogin: new Date() } });
  const sessao = await emitirSessao(u);
  await registrarAuditoria({ usuarioId: u.id, entidade: "auth", entidadeId: u.id, acao: "mfa_ok" });
  return { usuario: sessaoDe(u), ...sessao };
}

export async function iniciarMfa(ctx: Contexto) {
  exigir(ehGestorOuPastor(ctx), "A verificação em duas etapas é para administradores e pastores.");
  const u = await prisma.usuario.findUnique({ where: { id: ctx.id } });
  if (!u) throw new HttpError(401, "Sessão inválida.");
  const secret = gerarSegredoTotp();
  await prisma.usuario.update({
    where: { id: u.id },
    data: { totpSecretEnc: cifrarSegredo(secret), totpAtivo: false, totpRecoveryHashes: null },
  });
  await registrarAuditoria({ usuarioId: u.id, entidade: "auth", entidadeId: u.id, acao: "mfa_setup_iniciado" });
  return { secret, otpauthUrl: urlOtpauth(secret, u.email) };
}

export async function confirmarMfa(ctx: Contexto, codigo: string) {
  exigir(ehGestorOuPastor(ctx), "A verificação em duas etapas é para administradores e pastores.");
  const u = await prisma.usuario.findUnique({ where: { id: ctx.id } });
  if (!u?.totpSecretEnc) throw new HttpError(400, "Inicie a ativação antes de confirmar.");
  const segredo = descifrarSegredo(u.totpSecretEnc);
  if (!segredo || !verificarTotp(segredo, codigo)) throw new HttpError(401, "Código inválido. Confira o código do aplicativo.");
  const codigos = Array.from({ length: 8 }, () => tokenAleatorio(6).replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase());
  await prisma.usuario.update({
    where: { id: u.id },
    data: { totpAtivo: true, totpRecoveryHashes: JSON.stringify(codigos.map((c) => sha256Hex(c))) },
  });
  await registrarAuditoria({ usuarioId: u.id, entidade: "auth", entidadeId: u.id, acao: "mfa_ativado" });
  return { codigosRecuperacao: codigos };
}

export async function desativarMfa(ctx: Contexto, senhaAtual: string, codigo: string) {
  exigir(ehGestorOuPastor(ctx), "A verificação em duas etapas é para administradores e pastores.");
  const u = await prisma.usuario.findUnique({ where: { id: ctx.id } });
  if (!u?.totpAtivo) throw new HttpError(400, "A verificação em duas etapas já está desativada.");
  if (!u.senhaHash || !(await verificarSenha(u.senhaHash, senhaAtual)))
    throw new HttpError(400, "A senha atual não confere.");
  if (!conferirCodigo(u, codigo).ok) throw new HttpError(401, "Código inválido.");
  await prisma.usuario.update({
    where: { id: u.id },
    data: { totpSecretEnc: null, totpAtivo: false, totpRecoveryHashes: null },
  });
  await prisma.refreshToken.deleteMany({ where: { usuarioId: u.id } });
  const sessao = await emitirSessao(u);
  await registrarAuditoria({ usuarioId: u.id, entidade: "auth", entidadeId: u.id, acao: "mfa_desativado" });
  return { usuario: sessaoDe(u), ...sessao };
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
