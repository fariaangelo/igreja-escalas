import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { HttpError } from "@/server/http";
import { verificarAcesso } from "./tokens";
import type { Contexto } from "./permissoes";

const ACCESS = "la_access";
const REFRESH = "la_refresh";

// Secure só quando o acesso é HTTPS de verdade: com cookie Secure, o navegador
// simplesmente não guarda/envia a sessão em http://192.168.x.x (rede interna),
// e o login no celular "some" (o PC em localhost funcionava por exceção do navegador).
export async function gravarSessao(access: string, refresh: string, req?: Request): Promise<void> {
  const c = await cookies();
  const viaHttps = req?.headers.get("x-forwarded-proto") === "https" || req?.headers.get("x-forwarded-protocol") === "https";
  const secure = viaHttps || env().APP_URL.startsWith("https://");
  const base = { httpOnly: true, secure, sameSite: "lax" as const };
  c.set(ACCESS, access, { ...base, path: "/", maxAge: env().ACCESS_TOKEN_TTL_MIN * 60 });
  // O refresh só viaja para as rotas de autenticação (respeitando o subcaminho do deploy).
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  c.set(REFRESH, refresh, { ...base, path: `${basePath}/api/auth`, maxAge: env().REFRESH_TOKEN_TTL_DAYS * 86400 });
}

export async function limparSessao(): Promise<void> {
  const c = await cookies();
  c.set(ACCESS, "", { path: "/", maxAge: 0 });
  c.set(REFRESH, "", { path: "/api/auth", maxAge: 0 });
}

export async function lerRefresh(): Promise<string | undefined> {
  return (await cookies()).get(REFRESH)?.value;
}

export async function carregarContexto(usuarioId: string): Promise<Contexto> {
  const u = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    include: { gruposMembro: true, areasMembro: true },
  });
  if (!u || !u.ativo) throw new HttpError(401, "Não autenticado.");
  return {
    id: u.id,
    igrejaId: u.igrejaId,
    nome: u.nome,
    email: u.email,
    apelido: u.apelido,
    telefone: u.telefone,
    papelGlobal: u.papelGlobal,
    deveTrocarSenha: u.deveTrocarSenha,
    totpAtivo: u.totpAtivo,
    emailVerificado: u.emailVerificado,
    grupos: Object.fromEntries(u.gruposMembro.map((g) => [g.grupoId, g.papel])),
    areas: Object.fromEntries(u.areasMembro.map((a) => [a.areaId, a.papel])),
  };
}

// Toda rota protegida começa com isto: valida o token e carrega papéis atuais do banco.
// Com senha temporária (deveTrocarSenha), só /api/auth/me e /api/auth/trocar-senha passam
// (via { permitirTrocaSenha: true }); o resto responde 403 com codigo para o app redirecionar.
export async function exigirUsuario(opts?: { permitirTrocaSenha?: boolean }): Promise<Contexto> {
  const token = (await cookies()).get(ACCESS)?.value;
  if (!token) throw new HttpError(401, "Não autenticado.");
  const payload = await verificarAcesso(token);
  if (!payload) throw new HttpError(401, "Sessão expirada.");
  const ctx = await carregarContexto(payload.sub);
  if (ctx.deveTrocarSenha && !opts?.permitirTrocaSenha)
    throw new HttpError(403, "Você precisa trocar sua senha temporária antes de continuar.", "TROCA_SENHA_OBRIGATORIA");
  return ctx;
}
