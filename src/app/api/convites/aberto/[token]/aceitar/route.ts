import { rota, lerJson } from "@/server/http";
import { aceitarConviteAbertoSchema } from "@/server/schemas/auth";
import { aceitarConviteAberto } from "@/server/services/convite-aberto.service";

export const POST = rota(async (req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  const dados = aceitarConviteAbertoSchema.parse(await lerJson(req));
  const { usuario, confirmacaoEnviada } = await aceitarConviteAberto(token, dados);
  // Sem sessão ainda: a conta só é liberada depois da confirmação do e-mail.
  return Response.json(
    { usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email }, confirmacaoEnviada },
    { status: 201 },
  );
});
