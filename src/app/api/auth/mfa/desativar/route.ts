import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario, gravarSessao } from "@/server/auth/session";
import { desativarMfa } from "@/server/services/auth.service";

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const { senhaAtual, codigo } = z.object({
    senhaAtual: z.string().min(1).max(128),
    codigo: z.string().trim().min(6).max(64),
  }).parse(await lerJson(req));
  const { usuario, access, refresh } = await desativarMfa(ctx, senhaAtual, codigo);
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario });
});
