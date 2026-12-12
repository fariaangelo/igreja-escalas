import { describe, expect, it } from "vitest";
import { estaNasProximas4Semanas, janelaProximas4Semanas } from "@/lib/janela-escalas";

describe("janela das próximas 4 semanas", () => {
  it("tem 28 dias corridos a partir de hoje (horário local)", () => {
    const agora = new Date("2026-12-12T18:30:00-03:00");
    const janela = janelaProximas4Semanas(agora);
    expect(janela.inicioISO).toBe("2026-12-12");
    expect(janela.fimISO).toBe("2027-01-08");
    expect(janela.datas).toHaveLength(28);
    expect(janela.datas[0]).toBe("2026-12-12");
    expect(janela.datas[27]).toBe("2027-01-08");
    expect(janela.fim.toISOString()).toBe("2027-01-09T03:00:00.000Z");
  });

  it("usa a data local UTC-3, não a do UTC", () => {
    // 2026-12-13T02:00Z ainda é 12/12 à noite em São Paulo.
    const janela = janelaProximas4Semanas(new Date("2026-12-13T02:00:00Z"));
    expect(janela.inicioISO).toBe("2026-12-12");
  });

  it("esconde culto que já passou hoje e culto além das 4 semanas", () => {
    const agora = new Date("2026-12-12T18:30:00-03:00");
    const janela = janelaProximas4Semanas(agora);
    expect(estaNasProximas4Semanas("2026-12-12T18:00:00-03:00", agora, janela)).toBe(false);
    expect(estaNasProximas4Semanas("2026-12-12T19:00:00-03:00", agora, janela)).toBe(true);
    expect(estaNasProximas4Semanas("2027-01-08T23:59:00-03:00", agora, janela)).toBe(true);
    expect(estaNasProximas4Semanas("2027-01-09T00:00:00-03:00", agora, janela)).toBe(false);
  });

  it("inclui culto excepcional em dia de semana sem modelo semanal", () => {
    const agora = new Date("2026-12-12T12:00:00-03:00"); // sábado
    const janela = janelaProximas4Semanas(agora);
    // Quarta-feira seguinte, dia sem culto-modelo típico.
    expect(estaNasProximas4Semanas("2026-12-16T19:30:00-03:00", agora, janela)).toBe(true);
  });
});
