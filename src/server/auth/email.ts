import { HttpError } from "@/server/http";
import { emailDeTeste, MENSAGEM_EMAIL_REAL } from "@/lib/email";

export function exigirEmailReal(email: string): void {
  if (emailDeTeste(email)) throw new HttpError(400, MENSAGEM_EMAIL_REAL);
}
