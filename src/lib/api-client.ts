// fetch para o navegador: se o token de acesso expirou (401), tenta renovar uma vez e repete.
// Se o usuário entrou com senha temporária (403 TROCA_SENHA_OBRIGATORIA), manda trocar a senha.
export async function fetchApi(url: string, init?: RequestInit): Promise<Response> {
  let r = await fetch(url, init);
  const ehAuth = url.endsWith("/login") || url.endsWith("/refresh");
  if (r.status === 401 && !ehAuth) {
    const renovou = await fetch("/api/auth/refresh", { method: "POST" });
    if (renovou.ok) r = await fetch(url, init);
  }
  if (r.status === 403 && typeof window !== "undefined" && !window.location.pathname.startsWith("/trocar-senha")) {
    try {
      const j = await r.clone().json();
      if (j?.codigo === "TROCA_SENHA_OBRIGATORIA") window.location.href = "/trocar-senha";
    } catch { /* corpo não-JSON: segue o fluxo normal */ }
  }
  return r;
}

export async function postJson(url: string, corpo: unknown): Promise<Response> {
  return fetchApi(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
}
