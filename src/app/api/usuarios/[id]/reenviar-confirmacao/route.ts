import { rota } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { reenviarConfirmacaoMembro } from "@/server/services/confirmacao-email.service";

type P = { params: Promise<{ id: string }> };

export const POST = rota(async (_req: Request, { params }: P) => {
  const ctx = await exigirUsuario();
  return Response.json(await reenviarConfirmacaoMembro(ctx, (await params).id));
});
