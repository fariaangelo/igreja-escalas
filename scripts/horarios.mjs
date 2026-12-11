import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
for (const [diaSemana, hora] of [[0, "09:30"], [5, "20:00"]])
  await prisma.cultoModelo.updateMany({ where: { diaSemana }, data: { hora } });
console.table(await prisma.cultoModelo.findMany({ select: { nome: true, hora: true } }));
await prisma.$disconnect();
