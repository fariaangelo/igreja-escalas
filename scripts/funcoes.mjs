// Cadastra ministérios e funções comuns. Pode rodar mais de uma vez: não duplica.
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const CATALOGO = {
  "Louvor": "Ministro,Regente,Vocal,Back vocal,Violão,Guitarra,Baixo,Teclado,Piano,Bateria,Percussão,Cajón,Saxofone,Violino,Flauta,Trompete",
  "Técnica": "Mesa de som,Projeção,Iluminação,Roadie",
  "Transmissão": "Operador de live,Câmera,Fotografia,Edição de vídeo",
  "Mídia": "Redes sociais,Design,Avisos",
  "Recepção": "Recepcionista,Introdutor,Boas-vindas a visitantes,Estacionamento",
  "Infantil": "Professor,Auxiliar,Berçário,Contador de histórias",
  "Ensino": "Professor da escola bíblica,Discipulador",
  "Jovens": "Líder de jovens,Líder de adolescentes",
  "Dança e Teatro": "Dança,Teatro,Coreógrafo",
  "Diaconia": "Diácono,Santa ceia,Ofertas,Portaria",
  "Palavra": "Dirigente,Pregador,Intérprete de Libras,Tradutor",
  "Oração": "Intercessor,Aconselhamento",
  "Apoio": "Cantina,Limpeza,Segurança,Manutenção,Decoração,Transporte",
};
const igreja = await prisma.igreja.findFirstOrThrow();
const existentes = await prisma.area.findMany({ where: { igrejaId: igreja.id }, include: { funcoes: true } });
const chave = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
for (const [nome, lista] of Object.entries(CATALOGO)) {
  const area = existentes.find((a) => chave(a.nome).includes(chave(nome)))
    ?? await prisma.area.create({ data: { nome, igrejaId: igreja.id } });
  const tem = (area.funcoes ?? []).map((f) => chave(f.nome));
  const novas = lista.split(",").filter((f) => !tem.includes(chave(f)));
  await prisma.funcao.createMany({ data: novas.map((f) => ({ nome: f, areaId: area.id })), skipDuplicates: true });
  console.log(`${area.nome}: ${novas.length} função(ões) nova(s)`);
}
await prisma.$disconnect();
