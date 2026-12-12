import { z } from "zod";
import { rota, lerJson, ipDe } from "@/server/http";
import { gravarSessao } from "@/server/auth/session";
import { verificarMfa } from "@/server/services/auth.service";

export const POST = rota(async (req: Request) => {
  const { mfaToken, codigo } = z.object({
    mfaToken: z.string().min(10).max(2000),
    codigo: z.string().trim().min(6).max(64),
  }).parse(await lerJson(req));
  const { usuario, access, refresh } = await verificarMfa(mfaToken, codigo, ipDe(req));
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario });
});
