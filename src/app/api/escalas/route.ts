import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rota, lerJson } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import { podeAdministrar, ehPastor, ehLiderLouvor, ehLiderDeAlgum } from "@/server/auth/permissoes";
import {
  ajustarVaga, adicionarMusicaAoCulto, adicionarVagaAoCulto, atribuir, criarEventoAvulso, definirGruposDoCulto, editarEvento, excluirEventoProgramacao,
  gerarProximas4Semanas, listarProximas,
  moverMusicaDoCulto, podeMontarRepertorio, remover, removerMusicaDoCulto, reordenarGruposDoCulto, responder,
} from "@/server/services/escala.service";

const modalidade = z.enum(["PRESENCIAL", "ONLINE", "AMBOS"]);
const acao = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("gerar") }),
  z.object({
    acao: z.literal("atribuir"), eventoId: z.string(), usuarioId: z.string(), funcaoId: z.string(),
    grupoId: z.string().optional(),
  }),
  z.object({ acao: z.literal("remover"), escalaId: z.string() }),
  z.object({
    acao: z.literal("ajustar_vaga"), eventoId: z.string(), funcaoId: z.string(),
    quantidade: z.number().int().min(1).max(20),
  }),
  z.object({
    acao: z.literal("adicionar_vaga"), eventoId: z.string(), funcaoId: z.string(),
    quantidade: z.number().int().min(1).max(20).optional(),
  }),
  z.object({
    acao: z.literal("criar_evento"), modeloId: z.string().min(1),
    titulo: z.string().trim().min(2).max(200).optional(),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    santaCeia: z.boolean().optional(),
    modalidade: modalidade.optional(),
    local: z.string().trim().max(200).nullable().optional(),
    linkTransmissao: z.string().trim().max(500).nullable().optional(),
    observacoes: z.string().trim().max(2000).nullable().optional(),
  }),
  z.object({ acao: z.literal("excluir_evento"), eventoId: z.string() }),
  z.object({ acao: z.literal("definir_grupos"), eventoId: z.string(), grupoIds: z.array(z.string()).max(10) }),
  z.object({ acao: z.literal("reordenar_grupos"), eventoId: z.string(), grupoIds: z.array(z.string()).max(10) }),
  z.object({
    acao: z.literal("editar_evento"), eventoId: z.string(),
    titulo: z.string().trim().min(2).max(200).optional(),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    santaCeia: z.boolean().optional(),
    modalidade: modalidade.optional(),
    local: z.string().trim().max(200).nullable().optional(),
    linkTransmissao: z.string().trim().max(500).nullable().optional(),
    observacoes: z.string().trim().max(2000).nullable().optional(),
  }),
  z.object({
    acao: z.literal("repertorio_adicionar"), eventoId: z.string(), musicaId: z.string(), grupoId: z.string(),
    tomUsado: z.string().trim().max(20).optional(),
  }),
  z.object({ acao: z.literal("repertorio_remover"), eventoMusicaId: z.string() }),
  z.object({
    acao: z.literal("repertorio_mover"), eventoMusicaId: z.string(),
    direcao: z.union([z.literal(-1), z.literal(1)]),
  }),
  z.object({
    acao: z.literal("responder"), escalaId: z.string(),
    status: z.enum(["PENDENTE", "CONFIRMADO", "RECUSADO"]),
    motivo: z.string().max(500).optional(),
  }),
]);

export const GET = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const gestor = podeAdministrar(ctx);
  const [listagem, usuarios, gruposTodos, todasMusicas, modelos, funcoes] = await Promise.all([
    listarProximas(ctx),
    prisma.usuario.findMany({
      where: { igrejaId: ctx.igrejaId, ativo: true }, orderBy: { nome: "asc" },
      select: {
        id: true, nome: true,
        funcoes: { select: { funcaoId: true } },
        gruposMembro: { select: { grupoId: true } },
      },
    }),
    prisma.grupo.findMany({
      where: { area: { igrejaId: ctx.igrejaId } }, orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
    prisma.musica.findMany({
      where: { igrejaId: ctx.igrejaId, ativa: true }, orderBy: { titulo: "asc" },
      select: {
        id: true, titulo: true, artista: true, tomOriginal: true,
        grupos: { select: { grupoId: true } },
      },
    }),
    prisma.cultoModelo.findMany({
      where: { igrejaId: ctx.igrejaId, ativo: true }, orderBy: [{ diaSemana: "asc" }, { hora: "asc" }],
      select: { id: true, nome: true, diaSemana: true, hora: true, modalidade: true, santaCeia: true },
    }),
    prisma.funcao.findMany({
      where: { area: { igrejaId: ctx.igrejaId } }, orderBy: { nome: "asc" },
      select: { id: true, nome: true, areaId: true, area: { select: { nome: true } } },
    }),
  ]);
  // Louvores que este usuário pode pôr no repertório (respeita a visibilidade por grupo).
  const musicas = todasMusicas.filter((m) =>
    gestor || m.grupos.length === 0 || m.grupos.some((g) => g.grupoId in ctx.grupos));
  const eventos = listagem.eventos.map((e) => ({
    ...e,
    podeRepertorio: podeMontarRepertorio(ctx, e.grupos.map((g) => g.grupoId)),
  }));
  return Response.json({
    eventos, periodo: listagem.periodo, usuarios, musicas, grupos: gruposTodos, modelos, funcoes, euId: ctx.id, gestor,
    podeGerar: gestor,
    podeEscalar: gestor || ehPastor(ctx) || ehLiderLouvor(ctx) || ehLiderDeAlgum(ctx) || Object.values(ctx.areas).includes("COORDENADOR"),
  });
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const bruto = (await lerJson(req)) as Record<string, unknown>;
  // Compatibilidade: o corpo antigo { mes } (sem "acao") continua gerando as próximas 4 semanas.
  const d = "acao" in bruto ? acao.parse(bruto) : acao.parse({ acao: "gerar" });
  switch (d.acao) {
    case "gerar": return Response.json(await gerarProximas4Semanas(ctx));
    case "atribuir": return Response.json(await atribuir(ctx, d), { status: 201 });
    case "remover": return Response.json(await remover(ctx, d.escalaId));
    case "criar_evento": return Response.json(await criarEventoAvulso(ctx, d), { status: 201 });
    case "excluir_evento": return Response.json(await excluirEventoProgramacao(ctx, d.eventoId));
    case "ajustar_vaga": return Response.json(await ajustarVaga(ctx, d));
    case "adicionar_vaga": return Response.json(await adicionarVagaAoCulto(ctx, d), { status: 201 });
    case "definir_grupos": return Response.json(await definirGruposDoCulto(ctx, d));
    case "reordenar_grupos": return Response.json(await reordenarGruposDoCulto(ctx, d));
    case "editar_evento": return Response.json(await editarEvento(ctx, d));
    case "repertorio_adicionar": return Response.json(await adicionarMusicaAoCulto(ctx, d), { status: 201 });
    case "repertorio_remover": return Response.json(await removerMusicaDoCulto(ctx, d.eventoMusicaId));
    case "repertorio_mover": return Response.json(await moverMusicaDoCulto(ctx, d.eventoMusicaId, d.direcao));
    case "responder": return Response.json(await responder(ctx, d.escalaId, d.status, d.motivo));
  }
});
