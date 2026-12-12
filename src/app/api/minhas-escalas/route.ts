import { rota } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { listarMinhasEscalas } from "@/server/services/escala.service";

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  return Response.json({ eventos: await listarMinhasEscalas(ctx), euId: ctx.id });
});
