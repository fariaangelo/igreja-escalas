const DIA = 86_400_000;
// Semanas contadas de segunda a domingo: sexta e domingo do mesmo fim de semana caem juntos.
const semana = (d: Date) => Math.floor((d.getTime() / DIA + 3) / 7);

export function indiceRodizio(data: Date, ancora: Date, aCadaSemanas: number, total: number) {
  const passos = Math.floor((semana(data) - semana(ancora)) / aCadaSemanas);
  return ((passos % total) + total) % total;
}

// Escolhe `quantidade` pessoas a partir de `inicio` (rodízio), pulando quem
// está indisponível na data. Volta no máximo uma volta completa na lista.
export function escolherPessoas(
  usuarioIds: string[],
  inicio: number,
  quantidade: number,
  disponivel: (usuarioId: string) => boolean,
): string[] {
  if (!usuarioIds.length || quantidade <= 0) return [];
  const escolhidos: string[] = [];
  for (let i = 0; i < usuarioIds.length && escolhidos.length < quantidade; i++) {
    const id = usuarioIds[(inicio + i) % usuarioIds.length];
    if (disponivel(id)) escolhidos.push(id);
  }
  return escolhidos;
}

export type PeriodoIndisponivel = { usuarioId: string; inicio: string; fim: string }; // "YYYY-MM-DD" (data local)

// Compara como texto: datas ISO "YYYY-MM-DD" ordenam igual ao calendário.
export function indisponivelEm(periodos: PeriodoIndisponivel[], usuarioId: string, dataIsoLocal: string): boolean {
  return periodos.some((p) => p.usuarioId === usuarioId && p.inicio <= dataIsoLocal && dataIsoLocal <= p.fim);
}
