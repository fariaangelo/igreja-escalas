import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rota, lerJson, HttpError } from "@/server/http";
import { exigirUsuario } from "@/server/auth/session";
import {
  exigir, podeAdministrar, podeGerirMusica, ehPastor, ehLiderLouvor, ehLiderDe, ehLiderDeAlgum, ehCoordenadorDe,
  gruposLiderados, areasCoordenadas, type Contexto,
} from "@/server/auth/permissoes";
import { registrarAuditoria } from "@/server/audit";
import type { Prisma } from "@prisma/client";

const nome = z.string().trim().min(2, "Informe o nome (mínimo 2 letras)").max(80);
const vagaInput = z.object({
  funcaoId: z.string().min(1),
  quantidade: z.number().int().min(1).max(20),
  obrigatoria: z.boolean().default(true),
  ativaPorPadrao: z.boolean().default(true),
});
const acao = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("igreja"), nome: z.string().trim().min(2, "Informe o nome da igreja").max(120) }),
  z.object({ tipo: z.literal("area"), id: z.string().optional(), nome }),
  z.object({ tipo: z.literal("area_excluir"), id: z.string() }),
  z.object({ tipo: z.literal("funcao"), id: z.string().optional(), areaId: z.string(), nome }),
  z.object({ tipo: z.literal("funcao_excluir"), id: z.string() }),
  z.object({ tipo: z.literal("grupo"), id: z.string().optional(), areaId: z.string(), nome }),
  z.object({ tipo: z.literal("grupo_excluir"), id: z.string() }),
  z.object({ tipo: z.literal("atribuir_funcao"), usuarioId: z.string(), funcaoId: z.string(), atribuido: z.boolean() }),
  z.object({
    tipo: z.literal("grupo_membro"), grupoId: z.string(), usuarioId: z.string(), membro: z.boolean(),
    papel: z.enum(["LIDER", "MEMBRO"]).default("MEMBRO"),
  }),
  z.object({
    tipo: z.literal("grupo_membros_lote"), grupoId: z.string(),
    usuarioIds: z.array(z.string()).min(1, "Escolha ao menos uma pessoa").max(100),
    papel: z.enum(["LIDER", "MEMBRO"]).default("MEMBRO"),
  }),
  z.object({
    tipo: z.literal("regra"), id: z.string().optional(),
    modeloId: z.string(), funcaoId: z.string(),
    regraTipo: z.enum(["FIXO", "RODIZIO"]),
    grupoId: z.string().nullable().optional(),
    unidade: z.enum(["CULTO", "FIM_DE_SEMANA"]).default("CULTO"),
    aCadaSemanas: z.number().int().min(1).max(12).default(1),
    ancora: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data âncora inválida").nullable().optional(),
    pessoaIds: z.array(z.string()).min(1, "Escolha ao menos uma pessoa").max(50),
  }),
  z.object({ tipo: z.literal("regra_excluir"), id: z.string() }),
  z.object({
    tipo: z.literal("culto"), id: z.string().optional(), nome,
    diaSemana: z.number().int().min(0).max(6),
    hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido"),
    modalidade: z.enum(["PRESENCIAL", "ONLINE", "AMBOS"]).optional(),
    remoto: z.boolean().optional(), // legado: true vira ONLINE quando modalidade não vem
    ativo: z.boolean(), santaCeia: z.boolean().default(false),
    vagas: z.array(vagaInput).max(100),
    grupoIds: z.array(z.string()).default([]),
  }),
  z.object({ tipo: z.literal("culto_excluir"), id: z.string() }),
]);

// Gestor (ADMIN/PASTOR) faz tudo. Líder de grupo/coordenador só na(s) sua(s) área(s):
// funções da área, membros dos grupos que lidera e regras dos cultos desses grupos.
// O resto (cultos-modelo, áreas, grupos, igreja) é só do gestor.
async function liderOuCoordenadorDaArea(ctx: Contexto, areaId: string): Promise<boolean> {
  if (ehCoordenadorDe(ctx, areaId)) return true;
  // Líder de louvor (global): qualquer área que tenha grupos de louvor.
  if (ehLiderLouvor(ctx) && (await prisma.grupo.count({ where: { areaId } })) > 0) return true;
  const liderados = gruposLiderados(ctx);
  if (!liderados.length) return false;
  const grupos = await prisma.grupo.findMany({ where: { id: { in: liderados }, areaId }, select: { id: true } });
  return grupos.length > 0;
}

async function podeAgirNaConfig(ctx: Contexto, d: z.infer<typeof acao>): Promise<boolean> {
  if (podeAdministrar(ctx)) return true;
  switch (d.tipo) {
    case "funcao":
      return liderOuCoordenadorDaArea(ctx, d.areaId);
    case "funcao_excluir": {
      const f = await prisma.funcao.findFirst({ where: { id: d.id }, select: { areaId: true } });
      return !!f && liderOuCoordenadorDaArea(ctx, f.areaId);
    }
    case "atribuir_funcao": {
      const f = await prisma.funcao.findFirst({ where: { id: d.funcaoId }, select: { areaId: true } });
      return !!f && liderOuCoordenadorDaArea(ctx, f.areaId);
    }
    case "grupo_membro":
    case "grupo_membros_lote":
      // Atribuição membro↔grupo é só do gestor (ADMIN/PASTOR) — trata-se acima.
      return false;
    case "regra": {
      const [modeloGrupos, funcao] = await Promise.all([
        prisma.cultoModeloGrupo.findMany({ where: { modeloId: d.modeloId }, select: { grupoId: true } }),
        prisma.funcao.findFirst({ where: { id: d.funcaoId }, select: { areaId: true } }),
      ]);
      return !!funcao
        && (modeloGrupos.some((g) => ehLiderDe(ctx, g.grupoId)) || (ehLiderLouvor(ctx) && modeloGrupos.length > 0))
        && (await liderOuCoordenadorDaArea(ctx, funcao.areaId));
    }
    case "regra_excluir": {
      const regra = await prisma.regraEscala.findFirst({
        where: { id: d.id },
        include: { modelo: { include: { grupos: { select: { grupoId: true } } } }, funcao: { select: { areaId: true } } },
      });
      return !!regra
        && (regra.modelo.grupos.some((g) => ehLiderDe(ctx, g.grupoId)) || (ehLiderLouvor(ctx) && regra.modelo.grupos.length > 0))
        && (await liderOuCoordenadorDaArea(ctx, regra.funcao.areaId));
    }
    default:
      return false;
  }
}

export const GET = rota(async () => {
  const ctx = await exigirUsuario();
  const gestor = podeAdministrar(ctx);
  exigir(gestor || ehPastor(ctx) || ehLiderLouvor(ctx) || ehLiderDeAlgum(ctx) || areasCoordenadas(ctx).length > 0);
  const { igrejaId } = ctx;
  const [igreja, areas, cultos, grupos, usuarios, regras, indisponibilidades] = await Promise.all([
    prisma.igreja.findUnique({ where: { id: igrejaId }, select: { nome: true, logo: true } }),
    prisma.area.findMany({
      where: { igrejaId }, orderBy: { nome: "asc" },
      include: { funcoes: { orderBy: { nome: "asc" }, include: { usuarios: { select: { usuarioId: true } } } } },
    }),
    prisma.cultoModelo.findMany({
      where: { igrejaId }, orderBy: [{ diaSemana: "asc" }, { hora: "asc" }],
      include: { vagas: true, grupos: true },
    }),
    prisma.grupo.findMany({
      where: { area: { igrejaId } }, orderBy: { nome: "asc" },
      include: {
        area: { select: { id: true, nome: true } },
        membros: { select: { usuarioId: true, papel: true, usuario: { select: { nome: true } } } },
      },
    }),
    prisma.usuario.findMany({
      where: { igrejaId }, orderBy: { nome: "asc" },
      select: { id: true, nome: true, email: true, ativo: true, funcoes: { select: { funcaoId: true } } },
    }),
    prisma.regraEscala.findMany({
      where: { modelo: { igrejaId } },
      orderBy: [{ modelo: { diaSemana: "asc" } }, { funcao: { nome: "asc" } }],
      include: {
        modelo: { select: { id: true, nome: true, diaSemana: true, hora: true } },
        funcao: { include: { area: { select: { nome: true } } } },
        grupo: { select: { id: true, nome: true } },
        pessoas: { orderBy: { ordem: "asc" }, include: { usuario: { select: { nome: true } } } },
      },
    }),
    prisma.indisponibilidade.findMany({
      where: { usuario: { igrejaId } }, orderBy: { dataInicio: "desc" },
      include: { usuario: { select: { id: true, nome: true, email: true, ativo: true } } },
    }),
  ]);
  // Não-gestor (líder/coordenador) não vê e-mails nem indisponibilidades de fora dos seus grupos.
  let indisponiveisVisiveis = indisponibilidades;
  if (!gestor) {
    const liderados = gruposLiderados(ctx);
    const membrosDosGrupos = liderados.length
      ? await prisma.grupoMembro.findMany({ where: { grupoId: { in: liderados } }, select: { usuarioId: true } })
      : [];
    const idsPermitidos = new Set([ctx.id, ...membrosDosGrupos.map((m) => m.usuarioId)]);
    indisponiveisVisiveis = indisponibilidades.filter((p) => idsPermitidos.has(p.usuario.id));
  }
  const perfil = {
    gestor,
    podeGerirMusica: podeGerirMusica(ctx),
    liderLouvor: ehLiderLouvor(ctx),
    liderGrupos: gruposLiderados(ctx),
    coordenadorAreas: areasCoordenadas(ctx),
    euId: ctx.id,
  };
  return Response.json({
    igreja, areas, cultos, grupos, regras, perfil,
    usuarios: gestor ? usuarios : usuarios.map((u) => ({ ...u, email: "" })),
    indisponibilidades: indisponiveisVisiveis,
  });
});

export const POST = rota(async (req: Request) => {
  const ctx = await exigirUsuario();
  const { igrejaId } = ctx;
  const d = acao.parse(await lerJson(req));
  exigir(
    await podeAgirNaConfig(ctx, d),
    "Seu perfil só pode alterar as funções e escalas dos grupos/áreas que você lidera.",
  );
  let id: string;
  let detalhes: Prisma.InputJsonObject | undefined;

  if (d.tipo === "igreja") {
    // Nome exibido no topo/login (a criação da igreja é em /setup, primeira instalação).
    id = (await prisma.igreja.update({ where: { id: igrejaId }, data: { nome: d.nome } })).id;
  } else if (d.tipo === "area" || d.tipo === "area_excluir") {
    if (d.tipo === "area_excluir") {
      const area = await prisma.area.findFirst({ where: { id: d.id, igrejaId } });
      if (!area) throw new HttpError(404, "Ministério não encontrado.");
      const [funcoes, grupos] = await Promise.all([
        prisma.funcao.count({ where: { areaId: area.id } }),
        prisma.grupo.count({ where: { areaId: area.id } }),
      ]);
      if (funcoes || grupos)
        throw new HttpError(400, `Não é possível excluir "${area.nome}": exclua antes suas funções e grupos.`);
      await prisma.area.delete({ where: { id: area.id } });
      id = area.id;
    } else if (d.id) {
      const area = await prisma.area.findFirst({ where: { id: d.id, igrejaId } });
      if (!area) throw new HttpError(404, "Ministério não encontrado.");
      if (await prisma.area.findFirst({ where: { igrejaId, nome: d.nome, NOT: { id: area.id } } }))
        throw new HttpError(400, `Já existe um ministério chamado "${d.nome}".`);
      id = (await prisma.area.update({ where: { id: area.id }, data: { nome: d.nome } })).id;
    } else {
      if (await prisma.area.findFirst({ where: { igrejaId, nome: d.nome } }))
        throw new HttpError(400, `Já existe um ministério chamado "${d.nome}".`);
      id = (await prisma.area.create({ data: { igrejaId, nome: d.nome } })).id;
    }
  } else if (d.tipo === "funcao" || d.tipo === "funcao_excluir") {
    if (d.tipo === "funcao_excluir") {
      const funcao = await prisma.funcao.findFirst({ where: { id: d.id, area: { igrejaId } }, include: { area: true } });
      if (!funcao) throw new HttpError(404, "Função não encontrada.");
      const [vagasModelo, vagasEvento, escalas, regras] = await Promise.all([
        prisma.cultoModeloVaga.count({ where: { funcaoId: funcao.id } }),
        prisma.eventoVaga.count({ where: { funcaoId: funcao.id } }),
        prisma.escala.count({ where: { funcaoId: funcao.id } }),
        prisma.regraEscala.count({ where: { funcaoId: funcao.id } }),
      ]);
      if (vagasModelo || vagasEvento || escalas || regras)
        throw new HttpError(400, `Não é possível excluir "${funcao.nome}": ela está em uso em cultos, escalas ou regras. Remova-a dos cultos primeiro.`);
      await prisma.funcao.delete({ where: { id: funcao.id } });
      id = funcao.id;
    } else {
      const area = await prisma.area.findFirst({ where: { id: d.areaId, igrejaId } });
      if (!area) throw new HttpError(404, "Ministério não encontrado.");
      if (d.id && !(await prisma.funcao.findFirst({ where: { id: d.id, areaId: area.id } })))
        throw new HttpError(404, "Função não encontrada neste ministério.");
      if (await prisma.funcao.findFirst({ where: { areaId: area.id, nome: d.nome, NOT: d.id ? { id: d.id } : undefined } }))
        throw new HttpError(400, `Já existe uma função "${d.nome}" neste ministério.`);
      id = d.id
        ? (await prisma.funcao.update({ where: { id: d.id }, data: { nome: d.nome } })).id
        : (await prisma.funcao.create({ data: { areaId: area.id, nome: d.nome } })).id;
    }
  } else if (d.tipo === "grupo" || d.tipo === "grupo_excluir") {
    if (d.tipo === "grupo_excluir") {
      const grupo = await prisma.grupo.findFirst({ where: { id: d.id, area: { igrejaId } } });
      if (!grupo) throw new HttpError(404, "Grupo não encontrado.");
      const [eventos, regras, musicas] = await Promise.all([
        prisma.eventoGrupo.count({ where: { grupoId: grupo.id } }),
        prisma.regraEscala.count({ where: { grupoId: grupo.id } }),
        prisma.musicaGrupo.count({ where: { grupoId: grupo.id } }),
      ]);
      if (eventos || regras || musicas)
        throw new HttpError(400, `Não é possível excluir "${grupo.nome}": ele está em cultos já gerados, em regras de escala ou tem louvores vinculados.`);
      await prisma.grupo.delete({ where: { id: grupo.id } });
      id = grupo.id;
    } else {
      const area = await prisma.area.findFirst({ where: { id: d.areaId, igrejaId } });
      if (!area) throw new HttpError(404, "Ministério não encontrado.");
      if (d.id && !(await prisma.grupo.findFirst({ where: { id: d.id, areaId: area.id } })))
        throw new HttpError(404, "Grupo não encontrado neste ministério.");
      if (await prisma.grupo.findFirst({ where: { areaId: area.id, nome: d.nome, NOT: d.id ? { id: d.id } : undefined } }))
        throw new HttpError(400, `Já existe um grupo "${d.nome}" neste ministério.`);
      id = d.id
        ? (await prisma.grupo.update({ where: { id: d.id }, data: { nome: d.nome } })).id
        : (await prisma.grupo.create({ data: { areaId: area.id, nome: d.nome } })).id;
    }
  } else if (d.tipo === "atribuir_funcao") {
    const usuario = await prisma.usuario.findFirst({ where: { id: d.usuarioId, igrejaId } });
    if (!usuario) throw new HttpError(404, "Pessoa não encontrada.");
    if (!usuario.ativo) throw new HttpError(400, "Pessoa inativa não pode receber função.");
    const funcao = await prisma.funcao.findFirst({ where: { id: d.funcaoId, area: { igrejaId } } });
    if (!funcao) throw new HttpError(404, "Função não encontrada.");
    if (d.atribuido)
      await prisma.usuarioFuncao.upsert({
        where: { usuarioId_funcaoId: { usuarioId: usuario.id, funcaoId: funcao.id } },
        update: {}, create: { usuarioId: usuario.id, funcaoId: funcao.id },
      });
    else
      await prisma.usuarioFuncao.deleteMany({ where: { usuarioId: usuario.id, funcaoId: funcao.id } });
    id = usuario.id;
    detalhes = { funcaoId: funcao.id, atribuido: d.atribuido };
  } else if (d.tipo === "grupo_membro") {
    const grupo = await prisma.grupo.findFirst({ where: { id: d.grupoId, area: { igrejaId } } });
    if (!grupo) throw new HttpError(404, "Grupo não encontrado.");
    const usuario = await prisma.usuario.findFirst({ where: { id: d.usuarioId, igrejaId } });
    if (!usuario) throw new HttpError(404, "Pessoa não encontrada.");
    if (d.membro) {
      if (!usuario.ativo) throw new HttpError(400, "Pessoa inativa não pode entrar no grupo.");
      await prisma.grupoMembro.upsert({
        where: { grupoId_usuarioId: { grupoId: grupo.id, usuarioId: usuario.id } },
        update: { papel: d.papel }, create: { grupoId: grupo.id, usuarioId: usuario.id, papel: d.papel },
      });
    } else {
      await prisma.grupoMembro.deleteMany({ where: { grupoId: grupo.id, usuarioId: usuario.id } });
    }
    id = grupo.id;
    detalhes = { usuarioId: usuario.id, membro: d.membro, papel: d.membro ? d.papel : "REMOVIDO" };
  } else if (d.tipo === "grupo_membros_lote") {
    const grupo = await prisma.grupo.findFirst({ where: { id: d.grupoId, area: { igrejaId } } });
    if (!grupo) throw new HttpError(404, "Grupo não encontrado.");
    const ids = [...new Set(d.usuarioIds)];
    const pessoas = await prisma.usuario.findMany({
      where: { id: { in: ids }, igrejaId }, select: { id: true, nome: true, ativo: true },
    });
    if (pessoas.length !== ids.length) throw new HttpError(400, "Pessoa inválida no grupo.");
    const inativas = pessoas.filter((p) => !p.ativo).map((p) => p.nome);
    if (inativas.length) throw new HttpError(400, `Pessoa(s) inativa(s) não podem entrar no grupo: ${inativas.join(", ")}.`);
    await prisma.grupoMembro.createMany({
      data: ids.map((usuarioId) => ({ grupoId: grupo.id, usuarioId, papel: d.papel })),
      skipDuplicates: true,
    });
    id = grupo.id;
    detalhes = { quantidade: ids.length, papel: d.papel };
  } else if (d.tipo === "regra_excluir") {
    const regra = await prisma.regraEscala.findFirst({ where: { id: d.id, modelo: { igrejaId } } });
    if (!regra) throw new HttpError(404, "Regra não encontrada.");
    await prisma.regraEscala.delete({ where: { id: regra.id } });
    id = regra.id;
  } else if (d.tipo === "regra") {
    const modelo = await prisma.cultoModelo.findFirst({ where: { id: d.modeloId, igrejaId } });
    if (!modelo) throw new HttpError(404, "Culto não encontrado.");
    const funcao = await prisma.funcao.findFirst({
      where: { id: d.funcaoId, area: { igrejaId } }, include: { area: true },
    });
    if (!funcao) throw new HttpError(404, "Função não encontrada.");
    if (d.grupoId && !(await prisma.grupo.findFirst({ where: { id: d.grupoId, area: { igrejaId } } })))
      throw new HttpError(404, "Grupo não encontrado.");
    const pessoaIds = [...new Set(d.pessoaIds)];
    if (pessoaIds.length !== d.pessoaIds.length) throw new HttpError(400, "Pessoa repetida na regra.");
    const pessoas = await prisma.usuario.findMany({
      where: { id: { in: pessoaIds }, igrejaId }, select: { id: true, nome: true, ativo: true },
    });
    if (pessoas.length !== pessoaIds.length) throw new HttpError(400, "Pessoa inválida na regra.");
    const inativas = pessoas.filter((p) => !p.ativo).map((p) => p.nome);
    if (inativas.length) throw new HttpError(400, `Pessoa(s) inativa(s) não podem entrar na regra: ${inativas.join(", ")}.`);
    const comFuncao = await prisma.usuarioFuncao.findMany({
      where: { usuarioId: { in: pessoaIds }, funcaoId: funcao.id }, select: { usuarioId: true },
    });
    if (comFuncao.length !== pessoaIds.length) {
      const idsCom = new Set(comFuncao.map((v) => v.usuarioId));
      const sem = pessoas.filter((p) => !idsCom.has(p.id)).map((p) => p.nome);
      throw new HttpError(400, `Pessoa(s) sem a função ${funcao.nome} cadastrada: ${sem.join(", ")}. Atribua a função em Pessoas × funções.`);
    }
    if (await prisma.regraEscala.findFirst({
      where: { modeloId: modelo.id, funcaoId: funcao.id, NOT: d.id ? { id: d.id } : undefined },
    })) throw new HttpError(400, `Já existe uma regra para ${funcao.nome} neste culto. Edite a regra existente.`);
    if (d.id && !(await prisma.regraEscala.findFirst({ where: { id: d.id, modelo: { igrejaId } } })))
      throw new HttpError(404, "Regra não encontrada.");
    const ancoraStr = d.regraTipo === "RODIZIO" ? (d.ancora ?? new Date().toISOString().slice(0, 10)) : null;
    const ancora = ancoraStr ? new Date(`${ancoraStr}T00:00:00Z`) : null;
    if (ancora && Number.isNaN(ancora.getTime())) throw new HttpError(400, "Data âncora inválida.");
    const dadosRegra = {
      modeloId: modelo.id, funcaoId: funcao.id, tipo: d.regraTipo,
      grupoId: d.grupoId || null, unidade: d.unidade,
      aCadaSemanas: d.regraTipo === "RODIZIO" ? d.aCadaSemanas : 1, ancora,
    };
    id = await prisma.$transaction(async (tx) => {
      const r = d.id
        ? await tx.regraEscala.update({ where: { id: d.id }, data: dadosRegra })
        : await tx.regraEscala.create({ data: dadosRegra });
      await tx.regraPessoa.deleteMany({ where: { regraId: r.id } });
      await tx.regraPessoa.createMany({
        data: pessoaIds.map((usuarioId, ordem) => ({ regraId: r.id, usuarioId, ordem })),
      });
      return r.id;
    });
    detalhes = { modeloId: modelo.id, funcaoId: funcao.id, tipo: d.regraTipo };
  } else if (d.tipo === "culto_excluir") {
    const modelo = await prisma.cultoModelo.findFirst({ where: { id: d.id, igrejaId } });
    if (!modelo) throw new HttpError(404, "Culto não encontrado.");
    if (await prisma.evento.count({ where: { modeloId: modelo.id } }))
      throw new HttpError(400, "Este culto já tem datas geradas e não pode ser excluído. Desmarque \"Ativo\" para encerrar o modelo.");
    await prisma.cultoModelo.delete({ where: { id: modelo.id } });
    id = modelo.id;
  } else {
    // culto (criar/editar)
    const { tipo: _, id: atual, vagas, grupoIds, remoto: remotoLegado, ...campos } = d;
    const dadosModelo = { ...campos, modalidade: campos.modalidade ?? (remotoLegado ? "ONLINE" as const : "PRESENCIAL" as const) };
    const funcaoIds = [...new Set(vagas.map((v) => v.funcaoId))];
    if (funcaoIds.length !== vagas.length) throw new HttpError(400, "Função repetida nas vagas do culto.");
    const gruposUnicos = [...new Set(grupoIds)];
    // Só aceita funções, grupos e cultos da própria igreja.
    if (funcaoIds.length && (await prisma.funcao.count({ where: { id: { in: funcaoIds }, area: { igrejaId } } })) !== funcaoIds.length)
      throw new HttpError(400, "Função inválida.");
    if (gruposUnicos.length && (await prisma.grupo.count({ where: { id: { in: gruposUnicos }, area: { igrejaId } } })) !== gruposUnicos.length)
      throw new HttpError(400, "Grupo inválido.");
    if (await prisma.cultoModelo.findFirst({ where: { igrejaId, nome: campos.nome, NOT: atual ? { id: atual } : undefined } }))
      throw new HttpError(400, `Já existe um culto chamado "${campos.nome}".`);
    if (atual && !(await prisma.cultoModelo.findFirst({ where: { id: atual, igrejaId } })))
      throw new HttpError(404, "Culto não encontrado.");
    id = await prisma.$transaction(async (tx) => {
      const m = atual
        ? await tx.cultoModelo.update({ where: { id: atual }, data: dadosModelo })
        : await tx.cultoModelo.create({ data: { ...dadosModelo, igrejaId } });
      await tx.cultoModeloVaga.deleteMany({ where: { modeloId: m.id, funcaoId: { notIn: funcaoIds } } });
      for (const v of vagas)
        await tx.cultoModeloVaga.upsert({
          where: { modeloId_funcaoId: { modeloId: m.id, funcaoId: v.funcaoId } },
          update: { quantidade: v.quantidade, obrigatoria: v.obrigatoria, ativaPorPadrao: v.ativaPorPadrao },
          create: { modeloId: m.id, ...v },
        });
      await tx.cultoModeloGrupo.deleteMany({ where: { modeloId: m.id } });
      if (gruposUnicos.length)
        await tx.cultoModeloGrupo.createMany({ data: gruposUnicos.map((grupoId) => ({ modeloId: m.id, grupoId })) });
      return m.id;
    });
  }
  const salvarOuExcluir = ["area", "funcao", "grupo", "culto", "regra", "igreja"].includes(d.tipo) ? "salvar" : "excluir";
  const auditoria = d.tipo === "atribuir_funcao" ? "atribuir_funcao"
    : d.tipo === "grupo_membro" || d.tipo === "grupo_membros_lote" ? "grupo_membros" : salvarOuExcluir;
  await registrarAuditoria({ usuarioId: ctx.id, entidade: d.tipo, entidadeId: id, acao: auditoria, detalhes });
  return Response.json({ id });
});
