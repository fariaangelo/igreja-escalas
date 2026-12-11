import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { exigir, podeAdministrar } from "@/server/auth/permissoes";

const corpo = z.object({
  logo: z.string().max(400_000, "Imagem grande demais").regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "Imagem inválida").nullable(),
});

// A logo é servida daqui (com cache no navegador) em vez de embutida em base64
// no HTML de toda página — isso pesava cada troca de tela. O topo usa <img src="/api/logo">.
export const GET = rota(async () => {
  const igreja = await prisma.igreja.findFirst({ select: { logo: true } });
  const match = igreja?.logo ? /^data:image\/png;base64,(.*)$/.exec(igreja.logo) : null;
  if (!match) return new Response(null, { status: 404 });
  return new Response(Buffer.from(match[1], "base64"), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=3600, stale-while-revalidate=86400",
    },
  });
});

export const PUT = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  exigir(podeAdministrar(ctx));
  await prisma.igreja.update({ where: { id: ctx.igrejaId }, data: corpo.parse(await lerJson(req)) });
  return Response.json({ ok: true });
});
