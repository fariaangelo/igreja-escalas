import { rota, lerJson } from "@/server/http";
import { aceitarConviteSchema } from "@/server/schemas/auth";
import { aceitarConvite } from "@/server/services/convite.service";

export const POST = rota(async (req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  const dados = aceitarConviteSchema.parse(await lerJson(req));
  const { usuario, confirmacaoEnviada } = await aceitarConvite(token, dados);
  // Sem sessão ainda: a conta só é liberada depois da confirmação do e-mail.
  return Response.json(
    { usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email }, confirmacaoEnviada },
    { status: 201 },
  );
});
