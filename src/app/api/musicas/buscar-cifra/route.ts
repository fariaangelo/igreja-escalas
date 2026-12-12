import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { buscarLetraOnline, importarDeUrl, separarCifraColada } from "@/server/services/buscar-cifra.service";

const corpo = z.discriminatedUnion("modo", [
  z.object({ modo: z.literal("letra"), titulo: z.string().trim().max(200), artista: z.string().trim().max(200) }),
  z.object({ modo: z.literal("url"), url: z.string().trim().min(10).max(500) }),
  z.object({ modo: z.literal("colar"), texto: z.string().max(60000) }),
]);

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const d = corpo.parse(await lerJson(req));
  const resultado = d.modo === "letra" ? await buscarLetraOnline(ctx, d)
    : d.modo === "url" ? await importarDeUrl(ctx, d)
      : await separarCifraColada(ctx, d);
  return Response.json({ resultado });
});
