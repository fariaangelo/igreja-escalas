import { rota } from "@/server/http";
import { revogarConviteAberto } from "@/server/services/convite-aberto.service";
import { exigirUsuario } from "@/server/auth/session";

// O [token] aqui é o id do convite aberto (não o token do link, que só existe em hash).
export const POST = rota(async (_req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const ctx = await exigirUsuario();
  const { token } = await params;
  return Response.json(await revogarConviteAberto(ctx, token));
});
