import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rota, lerJson, HttpError } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { podeAdministrar, ehLiderLouvor, gruposLiderados, type Contexto } from "@/server/auth/permissoes";
import { registrarAuditoria } from "@/server/audit";
import { periodoValido } from "@/server/services/indisponibilidade";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
const corpo = z.object({
  id: z.string().optional(),
  usuarioId: z.string().optional(), // gestor: qualquer pessoa; líder: membros dos grupos que lidera; membro: só os próprios
  inicio: data, fim: data,
  motivo: z.string().trim().max(500).optional(),
});
const dia = (s: string) => new Date(`${s}T00:00:00Z`);

// Quem pode mexer nos períodos de outra pessoa: gestor (ADMIN/PASTOR) ou líder de um grupo dela.
async function podeGerirPeriodoDe(ctx: Contexto, usuarioId: string): Promise<boolean> {
  if (podeAdministrar(ctx) || usuarioId === ctx.id) return true;
  // Líder de louvor gerencia os membros de qualquer grupo de louvor.
  if (ehLiderLouvor(ctx)) {
    const vinculo = await prisma.grupoMembro.findFirst({ where: { usuarioId }, select: { grupoId: true } });
    if (vinculo) return true;
  }
  const liderados = gruposLiderados(ctx);
  if (!liderados.length) return false;
  const vinculo = await prisma.grupoMembro.findFirst({
    where: { usuarioId, grupoId: { in: liderados } }, select: { grupoId: true },
  });
  return !!vinculo;
}

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  const gestor = podeAdministrar(ctx);
  const liderados = ehLiderLouvor(ctx)
    ? (await prisma.grupo.findMany({ where: { area: { igrejaId: ctx.igrejaId } }, select: { id: true } })).map((g) => g.id)
    : gruposLiderados(ctx);
  const gerirOutros = gestor || liderados.length > 0;
  const idsGeridos = gestor ? null : [
    ctx.id,
    ...(liderados.length
      ? (await prisma.grupoMembro.findMany({ where: { grupoId: { in: liderados } }, select: { usuarioId: true } })).map((m) => m.usuarioId)
      : []),
  ];
  const [usuarios, indisponibilidades] = await Promise.all([
    gestor
      ? prisma.usuario.findMany({
          where: { igrejaId: ctx.igrejaId, ativo: true }, orderBy: { nome: "asc" },
          select: { id: true, nome: true, email: true },
        })
      : liderados.length
        ? prisma.usuario.findMany({
            where: {
              igrejaId: ctx.igrejaId, ativo: true,
              OR: [{ id: ctx.id }, { gruposMembro: { some: { grupoId: { in: liderados } } } }],
            },
            orderBy: { nome: "asc" },
            select: { id: true, nome: true, email: true },
          })
        : Promise.resolve([]),
    prisma.indisponibilidade.findMany({
      where: idsGeridos === null
        ? { usuario: { igrejaId: ctx.igrejaId } }
        : { usuarioId: { in: [...new Set(idsGeridos)] } },
      orderBy: { dataInicio: "desc" },
      include: { usuario: { select: { id: true, nome: true } } },
    }),
  ]);
  // `admin` na resposta = pode gerir períodos de outras pessoas (gestor ou líder).
  return Response.json({ admin: gerirOutros, euId: ctx.id, usuarios, indisponibilidades });
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const d = corpo.parse(await lerJson(req));
  if (!periodoValido(d.inicio, d.fim))
    throw new HttpError(400, "Período inválido: confira as datas (a final não pode ser anterior à inicial).");

  const alvoId = d.usuarioId ?? ctx.id;
  if (alvoId !== ctx.id && !(await podeGerirPeriodoDe(ctx, alvoId)))
    throw new HttpError(403, "Você só pode lançar indisponibilidade para você ou para membros dos grupos que lidera.");
  const alvo = await prisma.usuario.findFirst({ where: { id: alvoId, igrejaId: ctx.igrejaId } });
  if (!alvo) throw new HttpError(404, "Pessoa não encontrada.");

  if (await prisma.indisponibilidade.findFirst({
    where: {
      usuarioId: alvo.id,
      dataInicio: { lte: dia(d.fim) }, dataFim: { gte: dia(d.inicio) },
      ...(d.id ? { NOT: { id: d.id } } : {}),
    },
  })) throw new HttpError(400, "Este período se sobrepõe a outro já cadastrado para esta pessoa.");

  const dados = { dataInicio: dia(d.inicio), dataFim: dia(d.fim), motivo: d.motivo?.trim() ? d.motivo.trim() : null };
  let periodo;
  if (d.id) {
    const atual = await prisma.indisponibilidade.findFirst({ where: { id: d.id, usuarioId: alvo.id } });
    if (!atual) throw new HttpError(404, "Período não encontrado para esta pessoa.");
    periodo = await prisma.indisponibilidade.update({ where: { id: atual.id }, data: dados, include: { usuario: { select: { id: true, nome: true } } } });
  } else {
    periodo = await prisma.indisponibilidade.create({
      data: { ...dados, usuarioId: alvo.id }, include: { usuario: { select: { id: true, nome: true } } },
    });
  }
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "indisponibilidade", entidadeId: periodo.id,
    acao: d.id ? "editar" : "criar",
    detalhes: { pessoaId: alvo.id, inicio: d.inicio, fim: d.fim },
  });
  return Response.json(periodo, { status: d.id ? 200 : 201 });
});

export const DELETE = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const id = z.string().parse(new URL(req.url).searchParams.get("id"));
  const periodo = await prisma.indisponibilidade.findFirst({
    where: { id, usuario: { igrejaId: ctx.igrejaId } },
  });
  if (!periodo) throw new HttpError(404, "Período não encontrado.");
  if (!(await podeGerirPeriodoDe(ctx, periodo.usuarioId)))
    throw new HttpError(403, "Você só pode excluir seus próprios períodos ou os dos membros que lidera.");
  await prisma.indisponibilidade.delete({ where: { id: periodo.id } });
  await registrarAuditoria({ usuarioId: ctx.id, entidade: "indisponibilidade", entidadeId: periodo.id, acao: "excluir" });
  return Response.json({ id: periodo.id });
});
