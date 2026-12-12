import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { criarPreCadastro } from "@/server/services/usuario.service";

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json(await criarPreCadastro(ctx, await lerJson(req)), { status: 201 });
});
