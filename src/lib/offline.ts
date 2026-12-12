import { BASE_PATH } from "@/lib/ui";

/** Registra o service worker (somente em produção, para não interferir no HMR do dev). */
export async function registrarServiceWorker(): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` });
  } catch { /* sem SW: o app continua funcionando online */ }
}

/** Apaga os caches do app (usado no logout/exclusão: louvores vistos são por usuário). */
export async function limparCacheOffline(): Promise<void> {
  if (!("caches" in window)) return;
  try {
    const nomes = await caches.keys();
    await Promise.all(
      nomes.filter((n) => n.startsWith("escala-")).map((n) => caches.delete(n)),
    );
  } catch { /* segue o fluxo de saída mesmo assim */ }
}
