// Datas locais "YYYY-MM-DD" comparam como texto na ordem do calendário.
export function sobrepoe(inicio: string, fim: string, outroInicio: string, outroFim: string): boolean {
  return inicio <= outroFim && outroInicio <= fim;
}

export function periodoValido(inicio: string, fim: string): boolean {
  const ok = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime())
    && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
  return ok(inicio) && ok(fim) && fim >= inicio;
}
