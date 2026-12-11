import { rota } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { gerarSenhaTemporariaParaMembro } from "@/server/services/usuario.service";

type P = { params: Promise<{ id: string }> };

export const POST = rota(async (_req: Request, { params }: P) => {
  const ctx = await exigirUsuario();
  return Response.json(await gerarSenhaTemporariaParaMembro(ctx, (await params).id));
});
