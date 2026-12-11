import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public codigo?: string) {
    super(message);
  }
}

export function rota<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError)
        return Response.json({ erro: e.message, ...(e.codigo ? { codigo: e.codigo } : {}) }, { status: e.status });
      if (e instanceof ZodError)
        return Response.json({ erro: "Dados inválidos", detalhes: e.flatten().fieldErrors }, { status: 400 });
      console.error(e);
      return Response.json({ erro: "Erro interno" }, { status: 500 });
    }
  };
}

export async function lerJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
}

export function ipDe(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
