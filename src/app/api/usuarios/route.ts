import { rota, lerJson } from "@/server/http";
import { prisma } from "@/lib/prisma";
import { exigirUsuario } from "@/server/auth/session";
import { listarUsuarios, criarUsuario } from "@/server/services/usuario.service";

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  const [usuarios, funcoes, grupos] = await Promise.all([
    listarUsuarios(ctx),
    prisma.funcao.findMany({
      where: { area: { igrejaId: ctx.igrejaId } }, orderBy: [{ area: { nome: "asc" } }, { nome: "asc" }],
      select: { id: true, nome: true, areaId: true, area: { select: { nome: true } } },
    }),
    prisma.grupo.findMany({
      where: { area: { igrejaId: ctx.igrejaId } }, orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);
  return Response.json({ usuarios, euId: ctx.id, funcoes, grupos });
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json(await criarUsuario(ctx, await lerJson(req)), { status: 201 });
});
