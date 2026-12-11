import { BASE_PATH } from "@/lib/ui";

// fetch para o navegador: se o token de acesso expirou (401), tenta renovar uma vez e repete.
// Se o usuário entrou com senha temporária (403 TROCA_SENHA_OBRIGATORIA), manda trocar a senha.
// URLs começando com "/" ganham o subcaminho do deploy (ex.: /escala) automaticamente.
export async function fetchApi(url: string, init?: RequestInit): Promise<Response> {
  const urlBase = url.startsWith("/") ? `${BASE_PATH}${url}` : url;
  let r = await fetch(urlBase, init);
  const ehAuth = url.endsWith("/login") || url.endsWith("/refresh");
  if (r.status === 401 && !ehAuth) {
    const renovou = await fetch(`${BASE_PATH}/api/auth/refresh`, { method: "POST" });
    if (renovou.ok) r = await fetch(urlBase, init);
  }
  if (r.status === 403 && typeof window !== "undefined" && !window.location.pathname.startsWith(`${BASE_PATH}/trocar-senha`)) {
    try {
      const j = await r.clone().json();
      if (j?.codigo === "TROCA_SENHA_OBRIGATORIA") window.location.href = `${BASE_PATH}/trocar-senha`;
    } catch { /* corpo não-JSON: segue o fluxo normal */ }
  }
  return r;
}

export async function postJson(url: string, corpo: unknown): Promise<Response> {
  return fetchApi(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
}
