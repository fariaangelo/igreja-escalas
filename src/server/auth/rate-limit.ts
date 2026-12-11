// Limitador em memória (janela fixa). Suficiente para 1 instância do app;
// se escalar para várias instâncias, trocar por Redis/banco.
export function criarLimitador(max: number, janelaMs: number) {
  const store = new Map<string, { count: number; reset: number }>();
  return {
    bloqueado(chave: string, agora = Date.now()): boolean {
      const e = store.get(chave);
      if (!e || e.reset <= agora) return false;
      return e.count >= max;
    },
    registrarFalha(chave: string, agora = Date.now()): void {
      const e = store.get(chave);
      if (!e || e.reset <= agora) store.set(chave, { count: 1, reset: agora + janelaMs });
      else e.count += 1;
    },
    limpar(chave: string): void {
      store.delete(chave);
    },
  };
}
