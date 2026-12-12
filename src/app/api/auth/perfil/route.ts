import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario, limparSessao } from "@/server/auth/session";
import { atualizarMeuPerfil, excluirMinhaConta } from "@/server/services/usuario.service";

export const PUT = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json({ usuario: await atualizarMeuPerfil(ctx, await lerJson(req)) });
});

const excluirSchema = z.object({ senha: z.string().min(1).max(128) });

export const DELETE = rota(async (req: Request) => {
  const ctx = await exigirUsuario({ permitirTrocaSenha: true });
  const { senha } = excluirSchema.parse(await lerJson(req));
  await excluirMinhaConta(ctx, senha);
  await limparSessao();
  return Response.json({ ok: true });
});
