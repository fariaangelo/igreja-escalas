import { rota, lerJson } from "@/server/http";
import { conviteSchema } from "@/server/schemas/auth";
import { criarConvite } from "@/server/services/convite.service";
import { exigirUsuario } from "@/server/auth/session";

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const { email, papelGlobal } = conviteSchema.parse(await lerJson(req));
  return Response.json(await criarConvite(ctx, email, papelGlobal), { status: 201 });
});
