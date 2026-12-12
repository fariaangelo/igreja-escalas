// Base do deploy: "" na raiz ou "/escala" quando o app vive num subcaminho do domínio
// (definida no build via NEXT_PUBLIC_BASE_PATH). Use comBase() em links/redirects do navegador.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const comBase = (caminho: string) => `${BASE_PATH}${caminho}`;

// Classes reutilizáveis das telas (Etapa visual — antes cada página repetia as suas).
export const campo = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base shadow-sm focus:border-indigo-400";
export const rotulo = "block text-sm font-semibold text-gray-700";
export const botao = "rounded-lg bg-indigo-700 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50";
export const botaoSecundario = "rounded-lg border border-gray-300 bg-white px-4 py-2.5 font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
export const botaoPerigo = "rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50";
export const cartao = "rounded-2xl border border-gray-200 bg-white p-4 shadow-sm";
export const tituloSecao = "text-xl font-bold text-[#1e3a8a]";
export const selo = "inline-block rounded-full px-2.5 py-0.5 text-xs font-bold";
export const iconeBtn = "shrink-0 rounded-lg border border-gray-200 bg-white p-2 text-gray-600 transition hover:bg-gray-50";

/** Texto amigável do papel global (ADMIN/PASTOR/MEMBRO). */
export function rotuloPapel(papel: string): string {
  if (papel === "ADMIN") return "administrador";
  if (papel === "PASTOR") return "pastor";
  if (papel === "LIDER_LOUVOR") return "líder de louvor";
  return "membro";
}
export const ehGestorPapel = (papel: string) => papel === "ADMIN"; // só ADMIN é gestor (pastor NÃO tem todas as configurações)
