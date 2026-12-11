import { rota, lerJson } from "@/server/http";
import { esqueciSenhaSchema } from "@/server/schemas/auth";
import { solicitarReset } from "@/server/services/reset-senha.service";

export const POST = rota(async (req: Request) => {
  const { email } = esqueciSenhaSchema.parse(await lerJson(req));
  await solicitarReset(email);
  return Response.json({ ok: true, mensagem: "Se o e-mail estiver cadastrado, você receberá um link." });
});
