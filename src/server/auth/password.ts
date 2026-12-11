import argon2 from "argon2";
import { randomInt } from "node:crypto";

const COMUNS = new Set([
  "12345678", "123456789", "1234567890", "12345678910", "87654321", "11111111", "00000000",
  "password", "password1", "password123", "qwertyui", "qwerty123", "qwertyuiop", "abc12345",
  "senha123", "senha1234", "minhasenha", "mudar123", "trocar123", "admin123", "iloveyou",
  "brasil123", "brasileiro", "flamengo", "corinthians", "palmeiras", "saopaulo",
  "jesus123", "jesuscristo", "deusefiel", "aleluia1", "aleluia123", "gloriaadeus", "louvor123",
]);

// Retorna a mensagem de erro, ou null se a senha é aceitável.
export function validarSenha(senha: string, contexto?: { email?: string; nome?: string }): string | null {
  if (senha.length < 8) return "A senha deve ter no mínimo 8 caracteres.";
  if (senha.length > 128) return "A senha deve ter no máximo 128 caracteres.";
  const n = senha.toLowerCase();
  if (COMUNS.has(n)) return "Essa senha é muito comum. Escolha outra.";
  if (/^(.)\1+$/.test(senha)) return "A senha não pode ser um único caractere repetido.";
  if (contexto?.email && n === contexto.email.toLowerCase()) return "A senha não pode ser igual ao e-mail.";
  return null;
}

export const hashSenha = (senha: string) => argon2.hash(senha, { type: argon2.argon2id });

// Senha temporária para o primeiro acesso: 12 caracteres sem 0/O/1/l/I (fácil de ditar/copiar),
// sempre com maiúsculas, minúsculas e dígito. O usuário é obrigado a trocá-la no 1º login.
export function gerarSenhaTemporaria(): string {
  const maiusculas = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const minusculas = "abcdefghijkmnpqrstuvwxyz";
  const digitos = "23456789";
  const tudo = maiusculas + minusculas + digitos;
  const escolher = (grupo: string) => grupo[randomInt(grupo.length)];
  const chars = [escolher(maiusculas), escolher(minusculas), escolher(digitos)];
  while (chars.length < 12) chars.push(escolher(tudo));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export async function verificarSenha(hash: string, senha: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, senha);
  } catch {
    return false;
  }
}
