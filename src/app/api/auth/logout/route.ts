import { rota } from "@/server/http";
import { sair } from "@/server/services/auth.service";
import { lerRefresh, limparSessao } from "@/server/auth/session";

export const POST = rota(async () => {
  await sair(await lerRefresh());
  await limparSessao();
  return Response.json({ ok: true });
});
