import { rota } from "@/server/http";
import { consultarConviteAberto } from "@/server/services/convite-aberto.service";

export const GET = rota(async (_req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  return Response.json(await consultarConviteAberto(token));
});
