import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { confirmarMfa } from "@/server/services/auth.service";

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const { codigo } = z.object({ codigo: z.string().trim().min(6).max(64) }).parse(await lerJson(req));
  return Response.json(await confirmarMfa(ctx, codigo));
});
