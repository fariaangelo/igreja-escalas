import { createHmac, randomBytes } from "node:crypto";

// TOTP (RFC 6238) mínimo e sem dependências: segredo em base32, 6 dígitos, janela de ±1 passo (30s).
const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Codificar(bytes: Buffer): string {
  let bits = 0, valor = 0, out = "";
  for (const byte of bytes) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALFABETO[(valor >>> bits) & 31];
    }
  }
  if (bits > 0) out += ALFABETO[(valor << (5 - bits)) & 31];
  return out;
}

export function base32Decodificar(texto: string): Buffer {
  const limpo = texto.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0, valor = 0;
  const bytes: number[] = [];
  for (const ch of limpo) {
    const idx = ALFABETO.indexOf(ch);
    if (idx === -1) throw new Error("Caractere inválido no segredo TOTP");
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((valor >>> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

export function gerarSegredoTotp(): string {
  return base32Codificar(randomBytes(20));
}

function hotp(segredoBase32: string, contador: number): string {
  const chave = base32Decodificar(segredoBase32);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(contador));
  const hash = createHmac("sha1", chave).update(msg).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const codigo = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
    | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
  return String(codigo % 1_000_000).padStart(6, "0");
}

export function verificarTotp(segredoBase32: string, codigo: string, agoraMs: number = Date.now()): boolean {
  const limpo = codigo.replace(/\D/g, "");
  if (!/^\d{6}$/.test(limpo)) return false;
  try {
    const passo = Math.floor(agoraMs / 30_000);
    return [passo - 1, passo, passo + 1].some((c) => c >= 0 && hotp(segredoBase32, c) === limpo);
  } catch {
    return false;
  }
}

export function urlOtpauth(segredoBase32: string, conta: string, emissor = "Louvor & Escalas"): string {
  const label = `${encodeURIComponent(emissor)}:${encodeURIComponent(conta)}`;
  return `otpauth://totp/${label}?secret=${segredoBase32}&issuer=${encodeURIComponent(emissor)}&algorithm=SHA1&digits=6&period=30`;
}
