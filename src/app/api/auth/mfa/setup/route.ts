import { rota } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { iniciarMfa } from "@/server/services/auth.service";

export const POST = rota(async () => {
  const ctx = await exigirUsuario();
  return Response.json(await iniciarMfa(ctx));
});
