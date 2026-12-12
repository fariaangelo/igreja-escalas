import { rota, lerJson } from "@/server/http";
import { aceitarConviteAbertoSchema } from "@/server/schemas/auth";
import { aceitarConviteAberto } from "@/server/services/convite-aberto.service";
import { emitirSessao } from "@/server/services/auth.service";
import { gravarSessao } from "@/server/auth/session";

export const POST = rota(async (req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  const dados = aceitarConviteAbertoSchema.parse(await lerJson(req));
  const usuario = await aceitarConviteAberto(token, dados);
  const { access, refresh } = await emitirSessao(usuario);
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email } }, { status: 201 });
});
