import { z } from "zod";
import { rota, lerJson, ipDe, HttpError } from "@/server/http";
import { criarPrimeiraIgreja, precisaSetup } from "@/server/services/setup.service";
import { emailDeTeste, MENSAGEM_EMAIL_REAL } from "@/lib/email";
import { criarLimitador } from "@/server/auth/rate-limit";

// Tela de primeiro acesso é pública: limita tentativas por IP para não virar
// alvo de força bruta (o endpoint já devolve 409 depois de instalado).
const limiteSetup = criarLimitador(5, 15 * 60_000); // 5 POSTs por IP a cada 15 min

const corpo = z.object({
  igrejaNome: z.string().trim().min(2, "Informe o nome da igreja").max(120),
  nomeAdmin: z.string().trim().min(2, "Informe seu nome").max(120),
  // E-mail do administrador: precisa ser real para recuperar a senha.
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido").max(200)
    .refine((e) => !emailDeTeste(e), { message: MENSAGEM_EMAIL_REAL }),
  apelido: z.string().trim().max(40).optional(),
  senha: z.string().min(1).max(128),
});

// Público de propósito: é a tela de primeiro acesso de uma instalação nova.
// Depois que a primeira igreja é criada, o POST responde 409 e nada mais é criado.
export const GET = rota(async () => {
  return Response.json({ precisaSetup: await precisaSetup() });
});

export const POST = rota(async (req: Request) => {
  const ip = ipDe(req);
  if (limiteSetup.bloqueado(ip))
    throw new HttpError(429, "Muitas tentativas. Aguarde alguns minutos.");
  try {
    const d = corpo.parse(await lerJson(req));
    const { igreja, admin } = await criarPrimeiraIgreja(d);
    return Response.json(
      { igreja: { id: igreja.id, nome: igreja.nome }, usuario: { id: admin.id, nome: admin.nome, email: admin.email } },
      { status: 201 },
    );
  } catch (e) {
    // Conta a tentativa (dado inválido/instalação já existente); só o sucesso zera o limite.
    limiteSetup.registrarFalha(ip);
    throw e;
  }
});
