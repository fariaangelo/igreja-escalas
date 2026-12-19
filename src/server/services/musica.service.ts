import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/server/http";
import { registrarAuditoria } from "@/server/audit";
import { exigir, podeAdministrar, podeGerirMusica, podeCadastrarMusica, type Contexto } from "@/server/auth/permissoes";
import { preencherLinksAusentes, type LinksPreenchidos } from "@/server/services/buscar-links.service";
import { bpmValido, normalizarChaveMusica } from "@/lib/importar-musica";
import { normalizarNome } from "@/lib/normalizar-nome";

const texto = z.string().trim().max(20000).transform((v) => v || null);
const link = z.string().trim().refine((v) => !v || /^https?:\/\//.test(v), "Use um link começando com http").transform((v) => v || null);

export const musicaSchema = z.object({
  titulo: z.string().trim().min(1, "Informe o título").max(200).transform(normalizarNome),
  artista: z.string().trim().max(200).transform((v) => normalizarNome(v) || null),
  tomOriginal: texto,
  bpm: z.union([z.literal(""), z.coerce.number().int().min(30).max(300)]).transform((v) => (v === "" ? null : v)),
  letra: texto,
  cifra: z.string().max(20000).transform((v) => v.trimEnd() || null), // preserva o alinhamento dos acordes
  linkYoutube: link,
  linkSpotify: link,
  observacoes: texto,
  tags: z.string().transform((v) => [...new Set(v.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))]),
  ativa: z.boolean(),
  // Grupos de louvor que enxergam o louvor; ausente = não altera, [] = todos os grupos.
  // Atribuir grupos é do administrador, pastor ou líder de louvor — validado em salvar().
  grupoIds: z.array(z.string()).max(50).optional(),
});

// Visibilidade por grupo: quem gerencia louvor vê tudo; os demais só louvores sem
// grupo (gerais) e louvores dos grupos de que são membros (em qualquer papel).
function filtroVisibilidade(ctx: Contexto): Record<string, unknown> {
  if (podeGerirMusica(ctx)) return {};
  return {
    OR: [
      { grupos: { none: {} } },
      { grupos: { some: { grupo: { membros: { some: { usuarioId: ctx.id } } } } } },
    ],
  };
}

function podeVerGrupos(ctx: Contexto, grupos: { grupoId: string }[]): boolean {
  if (podeGerirMusica(ctx) || grupos.length === 0) return true;
  return grupos.some((g) => g.grupoId in ctx.grupos);
}

export async function listar(ctx: Contexto, busca: string, arquivadas: boolean) {
  const contem = { contains: busca, mode: "insensitive" as const };
  const filtros: Record<string, unknown>[] = [];
  if (busca) filtros.push({ OR: [{ titulo: contem }, { artista: contem }, { tags: { some: { tag: { nome: contem } } } }] });
  const visibilidade = filtroVisibilidade(ctx);
  if (Object.keys(visibilidade).length) filtros.push(visibilidade);
  const lista = await prisma.musica.findMany({
    where: {
      igrejaId: ctx.igrejaId,
      ativa: !arquivadas,
      ...(filtros.length ? { AND: filtros } : {}),
    },
    select: {
      id: true, titulo: true, artista: true, tomOriginal: true,
      grupos: { select: { grupo: { select: { id: true, nome: true } } } },
    },
    orderBy: { titulo: "asc" },
  });
  return lista.map((m) => ({
    ...m,
    titulo: normalizarNome(m.titulo),
    artista: m.artista ? normalizarNome(m.artista) : m.artista,
  }));
}

export async function obter(ctx: Contexto, id: string) {
  const m = await prisma.musica.findFirst({
    where: { id, igrejaId: ctx.igrejaId },
    include: {
      tags: { include: { tag: true } },
      grupos: { include: { grupo: { select: { id: true, nome: true } } } },
    },
  });
  if (!m || !podeVerGrupos(ctx, m.grupos)) throw new HttpError(404, "Louvor não encontrado.");
  return {
    ...m,
    titulo: normalizarNome(m.titulo),
    artista: m.artista ? normalizarNome(m.artista) : m.artista,
    tags: m.tags.map((t) => t.tag.nome).join(", "),
    grupos: m.grupos.map((g) => g.grupo),
  };
}

// Ranking dos louvores mais usados nos cultos (conta quantos eventos os têm no repertório),
// respeitando a visibilidade por grupo de quem consulta.
export async function maisUsadas(ctx: Contexto, limite: number) {
  const visibilidade = filtroVisibilidade(ctx);
  const filtros: Record<string, unknown>[] = [];
  if (Object.keys(visibilidade).length) filtros.push(visibilidade);
  const musicas = await prisma.musica.findMany({
    where: {
      igrejaId: ctx.igrejaId, ativa: true,
      ...(filtros.length ? { AND: filtros } : {}),
    },
    select: {
      id: true, titulo: true, artista: true, tomOriginal: true, bpm: true,
      grupos: { select: { grupo: { select: { id: true, nome: true } } } },
      _count: { select: { eventos: true } },
    },
    orderBy: [{ eventos: { _count: "desc" } }, { titulo: "asc" }],
    take: limite,
  });
  const ultimoUsoPorMusica = new Map<string, Date>();
  if (musicas.length) {
    const usos = await prisma.eventoMusica.findMany({
      where: { musicaId: { in: musicas.map((m) => m.id) } },
      orderBy: { evento: { dataHora: "desc" } },
      select: { musicaId: true, evento: { select: { dataHora: true } } },
    });
    for (const u of usos)
      if (!ultimoUsoPorMusica.has(u.musicaId)) ultimoUsoPorMusica.set(u.musicaId, u.evento.dataHora);
  }
  return musicas.map((m) => ({
    id: m.id,
    titulo: normalizarNome(m.titulo),
    artista: m.artista ? normalizarNome(m.artista) : m.artista,
    tomOriginal: m.tomOriginal, bpm: m.bpm,
    grupos: m.grupos.map((g) => g.grupo),
    usos: m._count.eventos,
    ultimoUso: ultimoUsoPorMusica.get(m.id) ?? null,
  }));
}

export async function salvar(ctx: Contexto, dados: unknown, id?: string) {
  exigir(podeCadastrarMusica(ctx));
  const { tags, grupoIds, ...campos } = musicaSchema.parse(dados);
  // Guarda o estado anterior para só completar links que já estavam vazios
  // (apagar um link na mão não deve ser "repreenchido" na hora seguinte).
  const anterior = id ? await obter(ctx, id) : null; // garante que é da mesma igreja (e visível ao usuário)

  // Atribuir louvor a grupos de louvor: administrador, pastor ou líder de louvor.
  let gruposUnicos: string[] | undefined;
  if (grupoIds !== undefined) {
    exigir(podeGerirMusica(ctx), "Só administrador, pastor ou líder de louvor pode atribuir louvores aos grupos de louvor.");
    gruposUnicos = [...new Set(grupoIds)];
    if (gruposUnicos.length
      && (await prisma.grupo.count({ where: { id: { in: gruposUnicos }, area: { igrejaId: ctx.igrejaId } } })) !== gruposUnicos.length)
      throw new HttpError(400, "Grupo inválido.");
  }

  const vinculos = tags.map((nome) => ({
    tag: {
      connectOrCreate: {
        where: { igrejaId_nome: { igrejaId: ctx.igrejaId, nome } },
        create: { igrejaId: ctx.igrejaId, nome },
      },
    },
  }));
  const vinculosGrupos = gruposUnicos?.map((grupoId) => ({ grupoId }));
  const m = id
    ? await prisma.musica.update({
        where: { id },
        data: {
          ...campos, tags: { deleteMany: {}, create: vinculos },
          ...(vinculosGrupos ? { grupos: { deleteMany: {}, create: vinculosGrupos } } : {}),
        },
      })
    : await prisma.musica.create({
        data: {
          ...campos, igrejaId: ctx.igrejaId, tags: { create: vinculos },
          ...(vinculosGrupos?.length ? { grupos: { create: vinculosGrupos } } : {}),
        },
      });
  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "musica", entidadeId: m.id, acao: id ? "editar" : "criar",
    ...(gruposUnicos ? { detalhes: { grupoIds: gruposUnicos } } : {}),
  });

  // Automação: se o louvor foi salvo sem link do YouTube e/ou do Spotify,
  // busca os dois agora (paralelo) e grava. Só completa o campo que já estava
  // vazio antes desta edição; falha de busca não derruba o salvamento.
  let links: LinksPreenchidos | null = null;
  const semYoutube = !anterior?.linkYoutube?.trim();
  const semSpotify = !anterior?.linkSpotify?.trim();
  if (semYoutube || semSpotify) {
    try {
      links = await preencherLinksAusentes(ctx, m.id, { youtube: semYoutube, spotify: semSpotify });
    } catch {
      links = null;
    }
  }
  return {
    id: m.id,
    ...(links?.fontes.length
      ? { linkYoutube: links.linkYoutube, linkSpotify: links.linkSpotify, linksAutomaticos: links.fontes }
      : {}),
  };
}

const importacaoSchema = z.object({
  modo: z.enum(["pular", "atualizar"]).default("pular"),
  musicas: z.array(z.object({
    titulo: z.string().trim().max(200).optional(),
    artista: z.string().trim().max(200).optional(),
    tomOriginal: z.string().trim().max(200).optional(),
    bpm: z.union([z.number(), z.string()]).optional(),
    letra: z.string().max(20000).optional(),
    cifra: z.string().max(20000).optional(),
    observacoes: z.string().max(20000).optional(),
    linkYoutube: z.string().trim().max(500).optional(),
    linkSpotify: z.string().trim().max(500).optional(),
    tags: z.array(z.string().trim().max(80)).max(30).optional(),
    ativa: z.boolean().optional(),
  }).passthrough()).min(1, "Nenhum louvor para importar").max(1000),
});

// Importação em lote (ex.: exportação do HolyLyrics convertida no navegador).
// Dedupe por título+artista (sem acento/caixa): modo "pular" ignora duplicadas,
// "atualizar" grava os campos preenchidos por cima das existentes.
export async function importar(ctx: Contexto, dados: unknown) {
  // Importação em lote do HolyLyrics: somente administrador
  // (pastor e líder de louvor continuam criando/editando louvores um a um).
  exigir(podeAdministrar(ctx), "Só o administrador pode importar louvores do HolyLyrics.");
  const { modo, musicas } = importacaoSchema.parse(dados);

  const existentes = await prisma.musica.findMany({
    where: { igrejaId: ctx.igrejaId }, select: { id: true, titulo: true, artista: true },
  });
  const porChave = new Map(existentes.map((m) => [normalizarChaveMusica(m.titulo, m.artista), m.id]));

  let criadas = 0, atualizadas = 0, puladas = 0;
  const erros: { indice: number; titulo: string; erro: string }[] = [];

  for (const [indice, c] of musicas.entries()) {
    let campos: z.infer<typeof musicaSchema>;
    try {
      campos = musicaSchema.parse({
        titulo: c.titulo ?? "", artista: c.artista ?? "", tomOriginal: c.tomOriginal ?? "",
        bpm: bpmValido(c.bpm) ?? "", letra: c.letra ?? "", cifra: c.cifra ?? "",
        linkYoutube: c.linkYoutube ?? "", linkSpotify: c.linkSpotify ?? "",
        observacoes: c.observacoes ?? "", tags: [...new Set(c.tags ?? [])].join(","), ativa: c.ativa ?? true,
      });
    } catch (e) {
      erros.push({
        indice, titulo: c.titulo ?? "(sem título)",
        erro: e instanceof z.ZodError
          ? Object.values(e.flatten().fieldErrors).flat().join(". ") || "Dados inválidos"
          : "Dados inválidos",
      });
      continue;
    }
    const { tags, ...camposMusica } = campos;
    const vinculos = tags.map((nome) => ({
      tag: {
        connectOrCreate: {
          where: { igrejaId_nome: { igrejaId: ctx.igrejaId, nome } },
          create: { igrejaId: ctx.igrejaId, nome },
        },
      },
    }));
    const chave = normalizarChaveMusica(camposMusica.titulo, camposMusica.artista);
    const existenteId = porChave.get(chave);
    if (existenteId) {
      if (modo === "pular") { puladas++; continue; }
      const data: Record<string, unknown> = { ativa: camposMusica.ativa };
      for (const [k, v] of Object.entries(camposMusica)) {
        if (k !== "ativa" && v !== null && v !== "") data[k] = v;
      }
      if (tags.length) data.tags = { deleteMany: {}, create: vinculos };
      await prisma.musica.update({ where: { id: existenteId }, data: data as never });
      atualizadas++;
    } else {
      const m = await prisma.musica.create({
        data: { ...camposMusica, igrejaId: ctx.igrejaId, tags: { create: vinculos } },
      });
      porChave.set(chave, m.id);
      criadas++;
    }
  }

  await registrarAuditoria({
    usuarioId: ctx.id, entidade: "musica", entidadeId: "importacao", acao: "importar",
    detalhes: { modo, criadas, atualizadas, puladas, erros: erros.length },
  });
  return { criadas, atualizadas, puladas, totalErros: erros.length, erros: erros.slice(0, 20) };
}
