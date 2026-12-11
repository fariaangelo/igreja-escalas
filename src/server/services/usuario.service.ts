import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { exigir, podeAdministrar, type Contexto } from "@/server/auth/permissoes";
import { gerarSenhaTemporaria, hashSenha, validarSenha } from "@/server/auth/password";

const nome = z.string().trim().min(2, "Informe o nome").max(120);
const email = z.string().trim().toLowerCase().email("Informe um e-mail válido").max(200);
const telefone = z.string().trim().max(30).optional();
const papel = z.enum(["ADMIN", "PASTOR", "MEMBRO"]);

export const criarUsuarioSchema = z.object({
  nome, email, telefone, papelGlobal: papel.default("MEMBRO"),
  senha: z.string().min(1).max(128),
});
export const atualizarUsuarioSchema = z.object({
  nome: nome.optional(),
  telefone: z.string().trim().max(30).nullable().optional(),
  papelGlobal: papel.optional(),
  ativo: z.boolean().optional(),
  // Multifunções/grupos: quando presentes, substituem os vínculos atuais do membro.
  funcaoIds: z.array(z.string()).max(200).optional(),
  grupoIds: z.array(z.string()).max(100).optional(),
});

const normalizarTelefone = (t?: string | null) => (t ? t.replace(/[^\d+]/g, "") || null : null);

export async function listarUsuarios(ctx: Contexto) {
  exigir(podeAdministrar(ctx));
  return prisma.usuario.findMany({
    where: { igrejaId: ctx.igrejaId },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    select: {
      id: true, nome: true, email: true, telefone: true, papelGlobal: true,
      ativo: true, emailVerificado: true, deveTrocarSenha: true, ultimoLogin: true, criadoEm: true,
      funcoes: { select: { funcaoId: true } },
      gruposMembro: { select: { grupoId: true, papel: true } },
    },
  });
}

// Cadastro direto pelo administrador (a pessoa recebe a senha dele e troca quando quiser).
export async function criarUsuario(ctx: Contexto, dados: unknown) {
  exigir(podeAdministrar(ctx));
  const d = criarUsuarioSchema.parse(dados);
  const erroSenha = validarSenha(d.senha, { email: d.email, nome: d.nome });
  if (erroSenha) throw new HttpError(400, erroSenha);
  if (await prisma.usuario.findUnique({ where: { email: d.email } }))
    throw new HttpError(409, "Já existe um usuário com este e-mail.");
  const usuario = await prisma.usuario.create({
    data: {
      igrejaId: ctx.igrejaId, nome: d.nome, email: d.email,
      telefone: normalizarTelefone(d.telefone), papelGlobal: d.papelGlobal,
      senhaHash: await hashSenha(d.senha),
      emailVerificado: true, // cadastrado presencialmente pelo administrador
    },
    select: { id: true, nome: true, email: true, papelGlobal: true, ativo: true },
  });
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "usuario", entidadeId: usuario.id, acao: "criar_direto",
    detalhes: { email: d.email, papelGlobal: d.papelGlobal },
  });
  return usuario;
}

export async function atualizarUsuario(ctx: Contexto, id: string, dados: unknown) {
  exigir(podeAdministrar(ctx));
  const d = atualizarUsuarioSchema.parse(dados);
  const alvo = await prisma.usuario.findFirst({ where: { id, igrejaId: ctx.igrejaId } });
  if (!alvo) throw new HttpError(404, "Membro não encontrado.");

  const vaiPerderGestor = alvo.papelGlobal !== "MEMBRO" && alvo.ativo
    && (d.papelGlobal === "MEMBRO" || d.ativo === false);
  if (vaiPerderGestor) {
    if (alvo.id === ctx.id && d.ativo === false)
      throw new HttpError(400, "Você não pode desativar a si mesmo.");
    const adminsAtivos = await prisma.usuario.count({
      where: { igrejaId: ctx.igrejaId, papelGlobal: { in: ["ADMIN", "PASTOR"] }, ativo: true },
    });
    if (adminsAtivos <= 1)
      throw new HttpError(400, "É preciso manter pelo menos um administrador ativo. Promova outro membro a administrador primeiro.");
  }

  // Multifunções/grupos (se vierem no corpo, substituem os vínculos atuais).
  const funcaoIds = d.funcaoIds !== undefined ? [...new Set(d.funcaoIds)] : undefined;
  const grupoIds = d.grupoIds !== undefined ? [...new Set(d.grupoIds)] : undefined;
  if (funcaoIds?.length
    && (await prisma.funcao.count({ where: { id: { in: funcaoIds }, area: { igrejaId: ctx.igrejaId } } })) !== funcaoIds.length)
    throw new HttpError(400, "Função inválida.");
  if (grupoIds?.length
    && (await prisma.grupo.count({ where: { id: { in: grupoIds }, area: { igrejaId: ctx.igrejaId } } })) !== grupoIds.length)
    throw new HttpError(400, "Grupo inválido.");

  const usuario = await prisma.$transaction(async (tx) => {
    const atualizado = await tx.usuario.update({
      where: { id: alvo.id },
      data: {
        ...(d.nome !== undefined ? { nome: d.nome } : {}),
        ...(d.telefone !== undefined ? { telefone: normalizarTelefone(d.telefone) } : {}),
        ...(d.papelGlobal !== undefined ? { papelGlobal: d.papelGlobal } : {}),
        ...(d.ativo !== undefined ? { ativo: d.ativo } : {}),
      },
      select: { id: true, nome: true, email: true, telefone: true, papelGlobal: true, ativo: true, deveTrocarSenha: true },
    });
    if (funcaoIds !== undefined) {
      await tx.usuarioFuncao.deleteMany({ where: { usuarioId: alvo.id } });
      if (funcaoIds.length)
        await tx.usuarioFuncao.createMany({ data: funcaoIds.map((funcaoId) => ({ usuarioId: alvo.id, funcaoId })) });
    }
    if (grupoIds !== undefined) {
      const atuais = await tx.grupoMembro.findMany({ where: { usuarioId: alvo.id }, select: { grupoId: true, papel: true } });
      const papelPorGrupo = new Map(atuais.map((g) => [g.grupoId, g.papel]));
      await tx.grupoMembro.deleteMany({ where: { usuarioId: alvo.id, grupoId: { notIn: grupoIds } } });
      for (const grupoId of grupoIds)
        await tx.grupoMembro.upsert({
          where: { grupoId_usuarioId: { grupoId, usuarioId: alvo.id } },
          update: {}, // mantém LIDER/MEMBRO de quem já era do grupo
          create: { grupoId, usuarioId: alvo.id, papel: papelPorGrupo.get(grupoId) ?? "MEMBRO" },
        });
    }
    return atualizado;
  });
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "usuario", entidadeId: usuario.id, acao: "atualizar",
    detalhes: { papelGlobal: usuario.papelGlobal, ativo: usuario.ativo },
  });
  return usuario;
}

// Admin/pastor gera uma senha temporária para quem ainda não tem acesso
// (membros de teste/antigos): no primeiro login a troca é obrigatória.
// A senha em claro é devolvida uma única vez, para o admin entregar à pessoa.
export async function gerarSenhaTemporariaParaMembro(ctx: Contexto, id: string) {
  exigir(podeAdministrar(ctx));
  const alvo = await prisma.usuario.findFirst({ where: { id, igrejaId: ctx.igrejaId } });
  if (!alvo) throw new HttpError(404, "Membro não encontrado.");
  if (!alvo.ativo) throw new HttpError(400, "Ative o membro antes de gerar a senha temporária (senão ele não consegue entrar).");
  const senha = gerarSenhaTemporaria();
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id: alvo.id }, data: { senhaHash: await hashSenha(senha), deveTrocarSenha: true } });
    await tx.refreshToken.deleteMany({ where: { usuarioId: alvo.id } });
  });
  await registrarAuditoria({ usuarioId: ctx.id, entidade: "usuario", entidadeId: alvo.id, acao: "senha_temporaria" });
  return { id: alvo.id, nome: alvo.nome, email: alvo.email, senhaTemporaria: senha };
}
