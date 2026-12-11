import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { atualizarMeuPerfil } from "@/server/services/usuario.service";

export const PUT = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json({ usuario: await atualizarMeuPerfil(ctx, await lerJson(req)) });
});
