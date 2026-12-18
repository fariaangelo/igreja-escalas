import { z } from "zod";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { buscarSpotifyMusica } from "@/server/services/spotify.service";

const corpo = z.object({
  titulo: z.string().trim().min(1, "Informe o título do louvor.").max(200),
  artista: z.string().trim().max(200).optional(),
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const d = corpo.parse(await lerJson(req));
  return Response.json({ resultado: await buscarSpotifyMusica(ctx, d) });
});
