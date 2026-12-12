import { prisma } from "@/lib/prisma";
import { HttpError } from "@/server/http";
import { hashSenha, rejeitarSeVazada, validarSenha } from "@/server/auth/password";
import { registrarAuditoria } from "@/server/audit";
import { normalizarApelido } from "@/server/services/usuario.service";

// Áreas/funções iniciais de uma instalação nova (editáveis depois em Configurações).
const AREAS_PADRAO: Record<string, string[]> = {
  // Vocal é dos grupos de louvor; instrumentos são dos levitas músicos do culto.
  Louvor: ["Vocal"],
  Levitas: ["Violão", "Guitarra", "Baixo", "Teclado", "Bateria", "Violino"],
  Técnica: ["Mesa de som", "Projeção"],
  Transmissão: ["Operador de live"],
};

export async function precisaSetup(): Promise<boolean> {
  return (await prisma.igreja.count()) === 0;
}

// Primeira instalação: cria a igreja e o primeiro ADMIN. Só é chamado quando
// ainda não há nenhuma igreja; o lock de transação evita cadastro duplicado
// em cliques simultâneos. Depois que existe uma igreja, o endpoint se fecha (409).
export async function criarPrimeiraIgreja(dados: {
  igrejaNome: string; nomeAdmin: string; email: string; senha: string; apelido?: string;
}) {
  const apelido = normalizarApelido(dados.apelido);
  const email = dados.email.trim().toLowerCase();
  const erroSenha = validarSenha(dados.senha, { email, nome: dados.nomeAdmin });
  if (erroSenha) throw new HttpError(400, erroSenha);
  await rejeitarSeVazada(dados.senha);
  const senhaHash = await hashSenha(dados.senha);

  const criado = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(727272)`;
    if ((await tx.igreja.count()) > 0)
      throw new HttpError(409, "Esta instalação já tem uma igreja cadastrada. Faça login.");
    if (await tx.usuario.findUnique({ where: { email } }))
      throw new HttpError(400, "Este e-mail já está em uso.");

    const igreja = await tx.igreja.create({ data: { nome: dados.igrejaNome.trim() } });
    const admin = await tx.usuario.create({
      data: {
        igrejaId: igreja.id, nome: dados.nomeAdmin.trim(), email, apelido, senhaHash,
        papelGlobal: "ADMIN", emailVerificado: true,
      },
    });
    for (const [nomeArea, funcoes] of Object.entries(AREAS_PADRAO)) {
      await tx.area.create({
        data: { igrejaId: igreja.id, nome: nomeArea, funcoes: { create: funcoes.map((nome) => ({ nome })) } },
      });
    }
    return { igreja, admin };
  });

  await registrarAuditoria({
    usuarioId: criado.admin.id, entidade: "igreja", entidadeId: criado.igreja.id, acao: "criar_setup",
  });
  return criado;
}
