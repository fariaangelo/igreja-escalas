import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { atualizarUsuario, excluirUsuario } from "@/server/services/usuario.service";

type P = { params: Promise<{ id: string }> };

export const PUT = rota(async (req: Request, { params }: P) => {
  const ctx = await exigirUsuario();
  return Response.json(await atualizarUsuario(ctx, (await params).id, await lerJson(req)));
});

export const DELETE = rota(async (_req: Request, { params }: P) => {
  const ctx = await exigirUsuario();
  return Response.json(await excluirUsuario(ctx, (await params).id));
});
