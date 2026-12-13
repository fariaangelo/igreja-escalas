// Janela móvel das próximas 4 semanas (28 dias corridos), no fuso da igreja
// (America/Sao_Paulo = UTC-3 fixo, sem horário de verão).
const DIA_MS = 86_400_000;

export const DIAS_PROXIMAS_SEMANAS = 28;

// Data local (America/Sao_Paulo = UTC-3 fixo) de um instante, "YYYY-MM-DD".
export const dataLocalISO = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

export type JanelaProximas4Semanas = {
  /** Início do dia atual (00:00 em UTC-3), instante em que a janela abre. */
  inicio: Date;
  /** Início do dia seguinte ao último dia da janela (exclusivo). */
  fim: Date;
  inicioISO: string;
  /** Último dia visível da janela, "YYYY-MM-DD". */
  fimISO: string;
  /** Todas as datas locais da janela, em ordem. */
  datas: string[];
};

export function janelaProximas4Semanas(agora: Date = new Date(), dias = DIAS_PROXIMAS_SEMANAS): JanelaProximas4Semanas {
  const inicioISO = dataLocalISO(agora);
  const inicio = new Date(`${inicioISO}T00:00:00-03:00`);
  const fim = new Date(inicio.getTime() + dias * DIA_MS);
  const datas = Array.from({ length: dias }, (_, i) => dataLocalISO(new Date(inicio.getTime() + i * DIA_MS)));
  return { inicio, fim, inicioISO, fimISO: datas[datas.length - 1], datas };
}

// Um culto aparece até a virada do dia (00:00 seguinte) e enquanto estiver
// dentro das próximas 4 semanas.
export function estaNasProximas4Semanas(
  dataHora: Date | string,
  agora: Date = new Date(),
  janela: JanelaProximas4Semanas = janelaProximas4Semanas(agora),
): boolean {
  const t = (dataHora instanceof Date ? dataHora : new Date(dataHora)).getTime();
  return t >= janela.inicio.getTime() && t < janela.fim.getTime();
}
