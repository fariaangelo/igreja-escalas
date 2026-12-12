// Modalidade de participação de um culto: só presencial, só online ou ambos.
export const MODALIDADES_CULTO = ["PRESENCIAL", "ONLINE", "AMBOS"] as const;
export type ModalidadeCulto = (typeof MODALIDADES_CULTO)[number];

export const rotuloModalidadeCulto: Record<ModalidadeCulto, string> = {
  PRESENCIAL: "Presencial",
  ONLINE: "Online",
  AMBOS: "Presencial e online",
};

export function classeModalidadeCulto(modalidade: ModalidadeCulto | undefined): string {
  if (modalidade === "ONLINE") return "bg-sky-100 text-sky-800";
  if (modalidade === "AMBOS") return "bg-violet-100 text-violet-800";
  return "bg-emerald-100 text-emerald-800";
}
