import { rota, lerJson } from "@/server/http";
import { aceitarConviteSchema } from "@/server/schemas/auth";
import { aceitarConvite } from "@/server/services/convite.service";
import { emitirSessao } from "@/server/services/auth.service";
import { gravarSessao } from "@/server/auth/session";

export const POST = rota(async (req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  const dados = aceitarConviteSchema.parse(await lerJson(req));
  const usuario = await aceitarConvite(token, dados);
  const { access, refresh } = await emitirSessao(usuario);
  await gravarSessao(access, refresh, req);
  return Response.json({ usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email } }, { status: 201 });
});
