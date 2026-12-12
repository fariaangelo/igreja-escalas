import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { obterEmailConfig, salvarEmailConfig, enviarEmailTeste } from "@/server/services/email-config.service";

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  return Response.json(await obterEmailConfig(ctx));
});

export const PUT = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json(await salvarEmailConfig(ctx, await lerJson(req)));
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const { para } = z.object({ para: z.string().trim().min(3).max(200) }).parse(await lerJson(req));
  return Response.json(await enviarEmailTeste(ctx, para));
});
