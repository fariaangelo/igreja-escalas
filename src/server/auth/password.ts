import argon2 from "argon2";
import { createHash, randomInt } from "node:crypto";
import { HttpError } from "@/server/http";

const COMUNS = new Set([
  "12345678", "123456789", "1234567890", "12345678910", "87654321", "11111111", "00000000",
  "password", "password1", "password123", "qwertyui", "qwerty123", "qwertyuiop", "abc12345",
  "senha123", "senha1234", "minhasenha", "mudar123", "trocar123", "admin123", "iloveyou",
  "brasil123", "brasileiro", "flamengo", "corinthians", "palmeiras", "saopaulo",
  "jesus123", "jesuscristo", "deusefiel", "aleluia1", "aleluia123", "gloriaadeus", "louvor123",
  "123456789012", "senha123456", "senha2024", "senha2025", "senha2026", "admin123456", "igreja123",
  "louvor2024", "louvor2025", "louvor2026", "deus123456", "fe12345678", "brasil2024", "vermelho123",
]);

const SEQUENCIAS = ["123456", "654321", "qwerty", "asdfgh", "zxcvbn", "abcdef", "111111", "000000"];

// Retorna a mensagem de erro, ou null se a senha é aceitável.
export function validarSenha(senha: string, contexto?: { email?: string; nome?: string }): string | null {
  if (senha.length < 12) return "A senha deve ter no mínimo 12 caracteres.";
  if (senha.length > 128) return "A senha deve ter no máximo 128 caracteres.";
  const n = senha.toLowerCase();
  if (COMUNS.has(n)) return "Essa senha é muito comum. Escolha outra.";
  if (SEQUENCIAS.some((s) => n.includes(s))) return "Essa senha tem uma sequência óbvia (123456, qwerty...). Escolha outra.";
  if (/^(.)\1+$/.test(senha)) return "A senha não pode ser um único caractere repetido.";
  const tipos = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(senha)).length;
  if (tipos < 3) return "Use pelo menos 3 tipos de caracteres (maiúsculas, minúsculas, números ou símbolos).";
  if (contexto?.email && n === contexto.email.toLowerCase()) return "A senha não pode ser igual ao e-mail.";
  if (contexto?.nome) {
    const partes = contexto.nome.toLowerCase().split(/\s+/).filter((p) => p.length >= 4);
    if (partes.some((p) => n.includes(p))) return "A senha não pode conter seu nome.";
  }
  return null;
}

// Checagem em listas públicas de vazamentos (API de faixa do Have I Been Pwned):
// só o prefixo do hash (5 chars) trafega. Se a rede falhar, não bloqueia (fail-open).
export async function senhaEstaVazada(senha: string): Promise<boolean> {
  try {
    const sha1 = createHash("sha1").update(senha).digest("hex").toUpperCase();
    const res = await fetch(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`, {
      headers: { "User-Agent": "louvor-escalas/1.0" },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const sufixo = sha1.slice(5);
    return (await res.text()).split("\n").some((l) => l.startsWith(sufixo));
  } catch {
    return false;
  }
}

export async function rejeitarSeVazada(senha: string): Promise<void> {
  if (await senhaEstaVazada(senha))
    throw new HttpError(400, "Essa senha já apareceu em vazamentos de dados conhecidos. Escolha outra, bem diferente.");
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
