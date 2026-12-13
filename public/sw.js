// Service worker do Voluntia.
// Cacheia apenas: arquivos estáticos do app e leituras de louvores
// (lista/detalhe já abertos, para ensaiar offline). Login, escalas,
// membros, perfil e demais APIs autenticadas NÃO são cacheados.
const CACHE_ESTATICO = "escala-estatico-v2";
const CACHE_LOUVORES = "escala-louvores-v1";
const CACHES = [CACHE_ESTATICO, CACHE_LOUVORES];

self.addEventListener("install", (evento) => {
  evento.waitUntil((async () => {
    const base = new URL("./", self.location.href);
    const cache = await caches.open(CACHE_ESTATICO);
    // Shell público para abrir o web app instalado mesmo na primeira navegação offline.
    for (const caminho of ["login", "manifest.webmanifest", "icons/voluntia-icone-192.png", "icons/voluntia-icone-512.png"]) {
      try { await cache.add(new URL(caminho, base)); } catch { /* tenta de novo na navegação */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.startsWith("escala-") && !CACHES.includes(n)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

function ehLeituraDeLouvores(url) {
  const caminho = url.pathname.replace(/\/$/, "");
  if (caminho.endsWith("/api/musicas")) return true;
  const m = caminho.match(/\/api\/musicas\/([^/]+)$/);
  return !!m && !["buscar-cifra", "importar", "mais-usadas"].includes(m[1]);
}

function ehEstatico(req, url) {
  return req.destination === "script"
    || req.destination === "style"
    || req.destination === "image"
    || req.destination === "font"
    || url.pathname.includes("/_next/static/")
    || url.pathname.includes("/icons/")
    || url.pathname.endsWith("/manifest.webmanifest")
    || url.pathname.endsWith("/favicon.ico");
}

async function buscarComTimeout(req, ms = 3000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(req, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Nunca cachear autenticação (login/logout/refresh/MFA/perfil).
  if (url.pathname.includes("/api/auth/")) return;

  if (ehLeituraDeLouvores(url)) {
    evento.respondWith((async () => {
      const cache = await caches.open(CACHE_LOUVORES);
      try {
        const resp = await buscarComTimeout(req.clone());
        if (resp.ok) await cache.put(req, resp.clone());
        return resp;
      } catch {
        const emCache = await cache.match(req, { ignoreSearch: false });
        if (emCache) return emCache;
        throw new Error("offline sem louvor em cache");
      }
    })());
    return;
  }

  if (ehEstatico(req, url)) {
    evento.respondWith((async () => {
      const cache = await caches.open(CACHE_ESTATICO);
      const emCache = await cache.match(req);
      const rede = fetch(req).then(async (resp) => {
        if (resp.ok) await cache.put(req, resp.clone());
        return resp;
      }).catch(() => emCache);
      return emCache || rede;
    })());
    return;
  }

  if (req.mode === "navigate") {
    evento.respondWith((async () => {
      const cache = await caches.open(CACHE_ESTATICO);
      try {
        const resp = await fetch(req);
        if (resp.ok) await cache.put(req, resp.clone());
        return resp;
      } catch {
        const emCache = await cache.match(req, { ignoreSearch: true });
        if (emCache) return emCache;
        const login = await cache.match(new URL("login", new URL("./", self.location.href)));
        if (login) return login;
        return new Response(
          "<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'><title>Escala Igreja</title></head><body style='font-family:sans-serif;padding:24px'><h1>Sem conexão</h1><p>Abra um louvor já visitado antes ou reconecte para carregar o restante do app.</p></body></html>",
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        );
      }
    })());
  }
  // Demais rotas (APIs de escalas/perfil/etc.): rede apenas, sem interceptar.
});
