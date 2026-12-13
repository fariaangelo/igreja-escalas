// Base do deploy: "" na raiz ou "/escala" quando o app vive num subcaminho do domínio
// (definida no build via NEXT_PUBLIC_BASE_PATH). Use comBase() em links/redirects do navegador.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const comBase = (caminho: string) => `${BASE_PATH}${caminho}`;

// Classes reutilizáveis das telas (Etapa visual — antes cada página repetia as suas).
export const campo = "w-full min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30";
export const rotulo = "block text-sm font-semibold text-gray-700";
export const botao = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-indigo-800 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";
export const botaoSecundario = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";
export const botaoPerigo = "inline-flex min-h-11 items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 active:translate-y-px";
export const cartao = "rounded-2xl border border-gray-200 bg-white p-4 shadow-sm";
export const tituloSecao = "text-lg font-bold text-indigo-900";
export const selo = "inline-block rounded-full px-2.5 py-0.5 text-xs font-bold";
export const iconeBtn = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white p-2 text-gray-600 transition hover:bg-gray-50 active:translate-y-px";

/** Texto amigável do papel global (ADMIN/PASTOR/MEMBRO). */
export function rotuloPapel(papel: string): string {
  if (papel === "ADMIN") return "administrador";
  if (papel === "PASTOR") return "pastor";
  if (papel === "LIDER_LOUVOR") return "líder de louvor";
  return "membro";
}
export const ehGestorPapel = (papel: string) => papel === "ADMIN"; // só ADMIN é gestor (pastor NÃO tem todas as configurações)
