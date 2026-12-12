import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { importar } from "@/server/services/musica.service";

// Recebe louvores já convertidos no navegador (JSON do HolyLyrics/TXT -> formato nosso).
// A conversão fica em src/lib/importar-musica.ts; aqui só valida, deduplica e grava.
export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  return Response.json(await importar(ctx, await lerJson(req)));
});
