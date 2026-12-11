import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario, gravarSessao } from "@/server/auth/session";
import { trocarSenha } from "@/server/services/auth.service";

const corpo = z.object({
  senhaAtual: z.string().min(1).max(128),
  novaSenha: z.string().min(1).max(128),
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario({ permitirTrocaSenha: true });
  const d = corpo.parse(await lerJson(req));
  const { usuario, access, refresh } = await trocarSenha(ctx, d.senhaAtual, d.novaSenha);
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario });
});
