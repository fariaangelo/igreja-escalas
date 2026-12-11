import { rota, lerJson } from "@/server/http";
import { redefinirSenhaSchema } from "@/server/schemas/auth";
import { redefinirSenha } from "@/server/services/reset-senha.service";

export const POST = rota(async (req: Request) => {
  const { token, senha } = redefinirSenhaSchema.parse(await lerJson(req));
  await redefinirSenha(token, senha);
  return Response.json({ ok: true });
});
