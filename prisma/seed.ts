import { PrismaClient, PapelGlobal, PapelGrupo, PapelArea, TipoRegra, UnidadeRodizio, ModalidadeCulto } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

// Horários e âncora vêm do ambiente (configuração). Os defaults são PLACEHOLDERS.
const HORA = {
  domingo: process.env.SEED_HORA_DOMINGO ?? "18:00",
  terca: process.env.SEED_HORA_TERCA ?? "19:30",
  sexta: process.env.SEED_HORA_SEXTA ?? "19:30",
};
const ANCORA = new Date(process.env.SEED_ANCORA_RODIZIO ?? "2026-11-23");

async function main() {
  const senhaInicial = process.env.SEED_SENHA_INICIAL;
  if (!senhaInicial) throw new Error("Defina SEED_SENHA_INICIAL no .env (sem padrão no código — nada de senha conhecida no seed).");
  const senhaHash = await argon2.hash(senhaInicial, { type: argon2.argon2id });

  const igreja = await prisma.igreja.upsert({
    where: { id: "igreja-padrao" },
    update: {},
    create: { id: "igreja-padrao", nome: "Comunidade Evangélica A Mão de Deus" },
  });

  // Áreas
  const area = {} as Record<"louvor" | "levitas" | "tecnica" | "transmissao", string>;
  for (const [k, nome] of [["louvor", "Louvor"], ["levitas", "Levitas"], ["tecnica", "Técnica"], ["transmissao", "Transmissão"]] as const) {
    const a = await prisma.area.upsert({
      where: { igrejaId_nome: { igrejaId: igreja.id, nome } },
      update: {}, create: { igrejaId: igreja.id, nome },
    });
    area[k] = a.id;
  }

  // Funções
  const defFuncoes: Record<string, string[]> = {
    louvor: ["Vocal"],
    levitas: ["Violão", "Guitarra", "Baixo", "Teclado", "Bateria", "Violino"],
    tecnica: ["Mesa de som", "Projeção"],
    transmissao: ["Operador de live"],
  };
  const funcao: Record<string, string> = {};
  for (const [k, nomes] of Object.entries(defFuncoes)) {
    for (const nome of nomes) {
      const f = await prisma.funcao.upsert({
        where: { areaId_nome: { areaId: area[k as keyof typeof area], nome } },
        update: {}, create: { areaId: area[k as keyof typeof area], nome },
      });
      funcao[nome] = f.id;
    }
  }

  // Grupos
  const grupo: Record<string, string> = {};
  for (const nome of ["Boa Obra", "Altares"]) {
    const g = await prisma.grupo.upsert({
      where: { areaId_nome: { areaId: area.louvor, nome } },
      update: {}, create: { areaId: area.louvor, nome },
    });
    grupo[nome] = g.id;
  }

  // Usuários de exemplo
  const mk = async (nome: string, email: string, papelGlobal: PapelGlobal = PapelGlobal.MEMBRO) =>
    (await prisma.usuario.upsert({
      where: { email },
      update: {},
      create: { igrejaId: igreja.id, nome, email, senhaHash, papelGlobal, emailVerificado: true },
    })).id;

  const admin = await mk("Administrador", "admin@exemplo.com", PapelGlobal.ADMIN);
  const priscila = await mk("Priscila", "priscila@exemplo.com");
  const elisangela = await mk("Elisangela", "elisangela@exemplo.com");
  const geovanna = await mk("Geovanna", "geovanna@exemplo.com");
  const live1 = await mk("Operador de Live 1 (exemplo)", "live1@exemplo.com");
  const live2 = await mk("Operador de Live 2 (exemplo)", "live2@exemplo.com");
  const tec = [
    await mk("Técnico 1 (exemplo)", "tecnico1@exemplo.com"),
    await mk("Técnico 2 (exemplo)", "tecnico2@exemplo.com"),
    await mk("Técnico 3 (exemplo)", "tecnico3@exemplo.com"),
  ];

  // Papéis por grupo/área
  const gm = (grupoId: string, usuarioId: string, papel: PapelGrupo) =>
    prisma.grupoMembro.upsert({
      where: { grupoId_usuarioId: { grupoId, usuarioId } },
      update: { papel }, create: { grupoId, usuarioId, papel },
    });
  await gm(grupo["Boa Obra"], priscila, PapelGrupo.LIDER);
  await gm(grupo["Altares"], priscila, PapelGrupo.LIDER);
  await gm(grupo["Boa Obra"], elisangela, PapelGrupo.MEMBRO);

  const am = (areaId: string, usuarioId: string, papel: PapelArea) =>
    prisma.areaMembro.upsert({
      where: { areaId_usuarioId: { areaId, usuarioId } },
      update: { papel }, create: { areaId, usuarioId, papel },
    });
  await am(area.louvor, priscila, PapelArea.MEMBRO);
  await am(area.louvor, elisangela, PapelArea.MEMBRO);
  await am(area.louvor, geovanna, PapelArea.MEMBRO);
  for (const t of tec) await am(area.tecnica, t, PapelArea.MEMBRO);
  await am(area.transmissao, live1, PapelArea.MEMBRO);
  await am(area.transmissao, live2, PapelArea.MEMBRO);

  // Funções das pessoas
  const uf = (usuarioId: string, nome: string) =>
    prisma.usuarioFuncao.upsert({
      where: { usuarioId_funcaoId: { usuarioId, funcaoId: funcao[nome] } },
      update: {}, create: { usuarioId, funcaoId: funcao[nome] },
    });
  await uf(priscila, "Teclado");
  await uf(elisangela, "Baixo");
  await uf(geovanna, "Baixo");
  await uf(live1, "Operador de live");
  await uf(live2, "Operador de live");
  for (const t of tec) { await uf(t, "Mesa de som"); await uf(t, "Projeção"); }

  // Modelos de culto
  const modelo = async (nome: string, diaSemana: number, hora: string, modalidade: ModalidadeCulto) =>
    (await prisma.cultoModelo.upsert({
      where: { igrejaId_nome: { igrejaId: igreja.id, nome } },
      update: {}, create: { igrejaId: igreja.id, nome, diaSemana, hora, modalidade },
    })).id;
  const mDom = await modelo("Culto de Domingo", 0, HORA.domingo, ModalidadeCulto.PRESENCIAL);
  const mTer = await modelo("Culto de Terça (live)", 2, HORA.terca, ModalidadeCulto.ONLINE);
  const mSex = await modelo("Culto de Sexta", 5, HORA.sexta, ModalidadeCulto.PRESENCIAL);

  const modeloGrupo = (modeloId: string, grupoId: string) =>
    prisma.cultoModeloGrupo.upsert({
      where: { modeloId_grupoId: { modeloId, grupoId } },
      update: {}, create: { modeloId, grupoId },
    });
  await modeloGrupo(mDom, grupo["Boa Obra"]);
  await modeloGrupo(mDom, grupo["Altares"]);
  await modeloGrupo(mSex, grupo["Boa Obra"]);

  // Vagas. Instrumentos do louvor: quantidade 1, não obrigatórios (PLACEHOLDER — ver perguntas).
  const vaga = (modeloId: string, nome: string, quantidade: number, obrigatoria: boolean, ativaPorPadrao = true) =>
    prisma.cultoModeloVaga.upsert({
      where: { modeloId_funcaoId: { modeloId, funcaoId: funcao[nome] } },
      update: { quantidade, obrigatoria, ativaPorPadrao },
      create: { modeloId, funcaoId: funcao[nome], quantidade, obrigatoria, ativaPorPadrao },
    });
  const instrumentos = ["Vocal", "Violão", "Guitarra", "Teclado", "Bateria"];
  // Domingo
  for (const i of instrumentos) await vaga(mDom, i, 1, false);
  await vaga(mDom, "Baixo", 1, true);
  await vaga(mDom, "Mesa de som", 1, true);
  await vaga(mDom, "Projeção", 1, true);
  await vaga(mDom, "Operador de live", 1, true);
  // Terça
  await vaga(mTer, "Operador de live", 1, true);
  // Sexta
  for (const i of instrumentos) await vaga(mSex, i, 1, false);
  await vaga(mSex, "Baixo", 1, true);
  await vaga(mSex, "Mesa de som", 1, true);
  await vaga(mSex, "Projeção", 1, false, false); // opcional: nasce desativada
  await vaga(mSex, "Operador de live", 1, true);

  // Regras (recriadas a cada seed para manter idempotência)
  await prisma.regraEscala.deleteMany({ where: { modeloId: { in: [mDom, mTer, mSex] } } });
  const regra = async (
    modeloId: string, nome: string, tipo: TipoRegra, unidade: UnidadeRodizio, pessoas: string[],
  ) => {
    await prisma.regraEscala.create({
      data: {
        modeloId, funcaoId: funcao[nome], tipo, unidade, aCadaSemanas: 1,
        ancora: tipo === TipoRegra.RODIZIO ? ANCORA : null,
        pessoas: { create: pessoas.map((usuarioId, ordem) => ({ usuarioId, ordem })) },
      },
    });
  };
  await regra(mDom, "Baixo", TipoRegra.FIXO, UnidadeRodizio.CULTO, [geovanna]);
  await regra(mSex, "Baixo", TipoRegra.RODIZIO, UnidadeRodizio.FIM_DE_SEMANA, [elisangela, geovanna]);
  await regra(mSex, "Operador de live", TipoRegra.RODIZIO, UnidadeRodizio.FIM_DE_SEMANA, [live1, live2]);
  await regra(mDom, "Operador de live", TipoRegra.RODIZIO, UnidadeRodizio.FIM_DE_SEMANA, [live1, live2]);
  await regra(mTer, "Operador de live", TipoRegra.FIXO, UnidadeRodizio.CULTO, [live1]);

  console.log("Seed concluído. Admin:", admin);
}

main().then(() => prisma.$disconnect()).catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
