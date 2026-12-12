import { rota, lerJson } from "@/server/http";
import { conviteAbertoSchema } from "@/server/schemas/auth";
import { criarConviteAberto, listarConvitesAbertos } from "@/server/services/convite-aberto.service";
import { exigirUsuario } from "@/server/auth/session";

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  return Response.json({ convites: await listarConvitesAbertos(ctx) });
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const { dias } = conviteAbertoSchema.parse(await lerJson(req));
  return Response.json(await criarConviteAberto(ctx, dias), { status: 201 });
});
