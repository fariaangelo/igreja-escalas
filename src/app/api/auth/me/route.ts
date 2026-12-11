import { rota } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";

export const GET = rota(async () => {
  const ctx = await exigirUsuario({ permitirTrocaSenha: true });
  return Response.json({ usuario: ctx });
});
