import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public codigo?: string) {
    super(message);
  }
}

// Métodos que alteram dados: exigem que Origin/Referer venham do próprio domínio (anti-CSRF).
const MUTANTES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function origemPropria(req: Request): boolean {
  const url = new URL(req.url);
  // Hosts aceitos: o que o app enxerga (Host) e o que o proxy repassa (X-Forwarded-Host).
  const esperados = new Set(
    [url.host, req.headers.get("x-forwarded-host")].filter((h): h is string => !!h && h !== ""),
  );
  const origem = req.headers.get("origin");
  if (origem) {
    if (origem === "null") return false;
    try {
      return esperados.has(new URL(origem).host);
    } catch {
      return false;
    }
  }
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return esperados.has(new URL(referer).host);
    } catch {
      return false;
    }
  }
  // Sem Origin/Referer: cliente não-browser (curl/script interno) — não há risco de CSRF.
  return true;
}

export function rota<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      const req = args[0];
      if (req instanceof Request && MUTANTES.has(req.method) && !origemPropria(req))
        return Response.json({ erro: "Origem não permitida" }, { status: 403 });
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
