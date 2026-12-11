import { rota, HttpError } from "@/server/http";
import { renovar } from "@/server/services/auth.service";
import { gravarSessao, lerRefresh, limparSessao } from "@/server/auth/session";

export const POST = rota(async (req: Request) => {
  const atual = await lerRefresh();
  if (!atual) throw new HttpError(401, "Não autenticado.");
  try {
    const { access, refresh } = await renovar(atual);
    await gravarSessao(access, refresh, req);
    return Response.json({ ok: true });
  } catch (e) {
    await limparSessao();
    throw e;
  }
});
