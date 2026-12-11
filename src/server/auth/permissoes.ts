import { HttpError } from "@/server/http";

export type PapelGlobal = "ADMIN" | "PASTOR" | "MEMBRO";
export type PapelGrupo = "LIDER" | "MEMBRO";
export type PapelArea = "COORDENADOR" | "MEMBRO";

// Quem está fazendo a requisição e o que pode: carregado do banco a cada requisição.
export interface Contexto {
  id: string;
  igrejaId: string;
  nome: string;
  email: string;
  apelido?: string | null;
  telefone?: string | null;
  papelGlobal: PapelGlobal;
  deveTrocarSenha?: boolean; // true após senha temporária do admin: só troca a senha até trocar
  grupos: Record<string, PapelGrupo>; // grupoId -> papel
  areas: Record<string, PapelArea>; // areaId -> papel
}

// Gestor global (ADMIN ou PASTOR): pode fazer todas as alterações.
export const ehAdmin = (c: Contexto) => c.papelGlobal === "ADMIN" || c.papelGlobal === "PASTOR";
export const ehGestor = ehAdmin;
export const ehLiderDe = (c: Contexto, grupoId: string) => c.grupos[grupoId] === "LIDER";
export const ehLiderDeAlgum = (c: Contexto) => Object.values(c.grupos).includes("LIDER");
export const gruposLiderados = (c: Contexto) =>
  Object.entries(c.grupos).filter(([, papel]) => papel === "LIDER").map(([grupoId]) => grupoId);
export const areasCoordenadas = (c: Contexto) =>
  Object.entries(c.areas).filter(([, papel]) => papel === "COORDENADOR").map(([areaId]) => areaId);
export const ehCoordenadorDe = (c: Contexto, areaId: string) => c.areas[areaId] === "COORDENADOR";

// Admin: usuários, áreas, grupos, modelos, regras, convites.
export const podeAdministrar = (c: Contexto) => ehAdmin(c);

// Líder de grupo: cadastra músicas e monta repertório/escala do louvor dos grupos que lidera.
export const podeCadastrarMusica = (c: Contexto) => ehAdmin(c) || ehLiderDeAlgum(c);
export const podeMontarRepertorio = (c: Contexto, grupoIds: string[]) =>
  ehAdmin(c) || grupoIds.some((g) => ehLiderDe(c, g));
export const podeEscalarLouvor = podeMontarRepertorio;

// Coordenador de área: escala as pessoas da sua área e ativa vagas opcionais (ex.: projeção na sexta).
export const podeEscalarArea = (c: Contexto, areaId: string) => ehAdmin(c) || ehCoordenadorDe(c, areaId);
export const podeAtivarVagaOpcional = podeEscalarArea;

// Confirmar/recusar escala: somente o próprio escalado (nem o admin).
export const podeResponderEscala = (c: Contexto, escala: { usuarioId: string }) => escala.usuarioId === c.id;

export function exigir(ok: boolean, mensagem = "Você não tem permissão para isso."): void {
  if (!ok) throw new HttpError(403, mensagem);
}
