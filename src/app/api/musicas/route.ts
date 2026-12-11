import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { podeAdministrar, podeCadastrarMusica } from "@/server/auth/permissoes";
import { listar, salvar } from "@/server/services/musica.service";

export const GET = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const q = new URL(req.url).searchParams;
  const musicas = await listar(ctx, q.get("busca")?.trim() ?? "", q.get("arquivadas") === "1");
  return Response.json({ musicas, podeEditar: podeCadastrarMusica(ctx), gestor: podeAdministrar(ctx) });
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json(await salvar(ctx, await lerJson(req)), { status: 201 });
});
