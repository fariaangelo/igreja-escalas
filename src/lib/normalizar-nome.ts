// Normaliza um nome/título: primeira letra maiúscula, demais minúsculas —
// exceto “Deus” (sempre D maiúsculo) e “Jesus” (sempre J maiúsculo).
export function normalizarNome(texto: string): string {
  const limpo = texto.trim().replace(/\s+/g, " ");
  if (!limpo) return "";
  const minusculo = limpo.toLocaleLowerCase("pt-BR");
  const comInicialMaiuscula = minusculo.replace(/[a-zà-öø-ÿ]/, (ch) => ch.toLocaleUpperCase("pt-BR"));
  return comInicialMaiuscula
    .replace(/\bdeus\b/g, "Deus")
    .replace(/\bjesus\b/g, "Jesus");
}
