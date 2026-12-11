import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function registrarAuditoria(d: {
  usuarioId?: string | null;
  entidade: string;
  entidadeId: string;
  acao: string;
  detalhes?: Prisma.InputJsonValue;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      usuarioId: d.usuarioId ?? null,
      entidade: d.entidade,
      entidadeId: d.entidadeId,
      acao: d.acao,
      detalhes: d.detalhes,
    },
  });
}
