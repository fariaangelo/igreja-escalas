import { rota, lerJson, ipDe } from "@/server/http";
import { loginSchema } from "@/server/schemas/auth";
import { login } from "@/server/services/auth.service";
import { gravarSessao } from "@/server/auth/session";

export const POST = rota(async (req: Request) => {
  const { identificador, senha } = loginSchema.parse(await lerJson(req));
  const resultado = await login(identificador, senha, ipDe(req));
  if ("mfaRequired" in resultado && resultado.mfaRequired)
    return Response.json({ usuario: resultado.usuario, mfaRequired: true, mfaToken: resultado.mfaToken });
  const { usuario, access, refresh } = resultado;
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario });
});
