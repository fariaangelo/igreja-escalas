import { rota, lerJson, ipDe } from "@/server/http";
import { loginSchema } from "@/server/schemas/auth";
import { login } from "@/server/services/auth.service";
import { gravarSessao } from "@/server/auth/session";

export const POST = rota(async (req: Request) => {
  const { email, senha } = loginSchema.parse(await lerJson(req));
  const { usuario, access, refresh } = await login(email, senha, ipDe(req));
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario });
});
