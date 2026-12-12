// E-mails de exemplo/teste não servem para recuperar a senha. Bloqueamos os domínios
// reservados para documentação/testes e os usados nos dados de exemplo do sistema.
const DOMINIOS_EXATOS = new Set([
  "exemplo.com", "exemplo.com.br", "exemplo.net", "exemplo.org",
  "example.com", "example.com.br", "example.org", "example.net",
  "teste.com", "teste.com.br", "test.com", "test.com.br", "test.org", "test.net",
  "localhost", "invalid",
]);
const SUFIXOS_RESERVADOS = [".test", ".example", ".invalid", ".localhost", ".local"];

export const MENSAGEM_EMAIL_REAL =
  "Use um e-mail real — e-mails de exemplo/teste não são aceitos, pois é por ele que você recupera a senha.";

export function emailDeTeste(valor: string): boolean {
  const email = valor.trim().toLowerCase();
  const arroba = email.lastIndexOf("@");
  if (arroba < 1) return false; // o formato é validado à parte
  const dominio = email.slice(arroba + 1);
  return DOMINIOS_EXATOS.has(dominio)
    || SUFIXOS_RESERVADOS.some((sufixo) => dominio.endsWith(sufixo))
    || dominio.startsWith("teste.") || dominio.startsWith("test.");
}
