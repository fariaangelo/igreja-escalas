import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { podeGerirMusica, podeCadastrarMusica } from "@/server/auth/permissoes";
import { prisma } from "@/lib/prisma";
import { obter, salvar } from "@/server/services/musica.service";

type P = { params: Promise<{ id: string }> };

export const GET = rota(async (_req: Request, { params }: P) => {
  const ctx = await exigirUsuario();
  const musica = await obter(ctx, (await params).id);
  const gestor = podeGerirMusica(ctx);
  const todosGrupos = gestor
    ? await prisma.grupo.findMany({
        where: { area: { igrejaId: ctx.igrejaId } }, orderBy: { nome: "asc" },
        select: { id: true, nome: true },
      })
    : [];
  return Response.json({ musica, podeEditar: podeCadastrarMusica(ctx), podeGerirGrupos: gestor, todosGrupos });
});

export const PUT = rota(async (req: Request, { params }: P) => {
  const ctx = await exigirUsuario();
  return Response.json(await salvar(ctx, await lerJson(req), (await params).id));
});
