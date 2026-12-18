import { rota } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { obterSpotifyConfig, salvarSpotifyConfig, testarSpotify } from "@/server/services/spotify.service";

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  return Response.json(await obterSpotifyConfig(ctx));
});

export const PUT = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    corpo = {};
  }
  return Response.json(await salvarSpotifyConfig(ctx, corpo));
});

export const POST = rota(async () => {
  const ctx = await exigirUsuario();
  return Response.json(await testarSpotify(ctx));
});
