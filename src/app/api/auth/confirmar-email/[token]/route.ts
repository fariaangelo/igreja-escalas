import { rota } from "@/server/http";
import { confirmarEmail } from "@/server/services/confirmacao-email.service";

export const GET = rota(async (_req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  return Response.json(await confirmarEmail(token));
});
