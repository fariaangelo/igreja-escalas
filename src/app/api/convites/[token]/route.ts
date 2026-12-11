import { rota } from "@/server/http";
import { consultarConvite } from "@/server/services/convite.service";

export const GET = rota(async (_req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  return Response.json(await consultarConvite(token));
});
