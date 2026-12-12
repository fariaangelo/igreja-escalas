import { rota, lerJson, ipDe } from "@/server/http";
import { reenviarConfirmacaoSchema } from "@/server/schemas/auth";
import { reenviarConfirmacaoPublica } from "@/server/services/confirmacao-email.service";

export const POST = rota(async (req: Request) => {
  const { email } = reenviarConfirmacaoSchema.parse(await lerJson(req));
  await reenviarConfirmacaoPublica(email, ipDe(req));
  // Resposta genérica: não revela se o e-mail existe ou se já foi confirmado.
  return Response.json({
    mensagem: "Se existir uma conta com este e-mail ainda não confirmada, enviamos um novo link de confirmação.",
  });
});
