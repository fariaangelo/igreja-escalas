import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";

export const sha256Hex = (valor: string) => createHash("sha256").update(valor).digest("hex");
export const tokenAleatorio = (bytes = 32) => randomBytes(bytes).toString("base64url");

const chave = () => new TextEncoder().encode(env().JWT_ACCESS_SECRET);

export async function assinarAcesso(usuarioId: string, papelGlobal: string): Promise<string> {
  return new SignJWT({ pap: papelGlobal })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(usuarioId)
    .setIssuedAt()
    .setExpirationTime(`${env().ACCESS_TOKEN_TTL_MIN}m`)
    .sign(chave());
}

// Desafio de MFA: JWT curto (5 min) e de uso único lógico (o login só completa
// após verificar o código); não serve como sessão (purpose diferente).
export async function assinarDesafioMfa(usuarioId: string): Promise<string> {
  return new SignJWT({ purpose: "mfa" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(usuarioId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(chave());
}

export async function verificarDesafioMfa(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    return payload.purpose === "mfa" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function verificarAcesso(token: string): Promise<{ sub: string; pap: string } | null> {
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    return { sub: payload.sub, pap: String(payload.pap ?? "MEMBRO") };
  } catch {
    return null;
  }
}
