import { HttpError } from "@/server/http";

export type PapelGlobal = "ADMIN" | "PASTOR" | "LIDER_LOUVOR" | "MEMBRO";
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
  totpAtivo?: boolean;
  emailVerificado?: boolean; // false: login bloqueado até confirmar o link enviado por e-mail
  grupos: Record<string, PapelGrupo>; // grupoId -> papel
  areas: Record<string, PapelArea>; // areaId -> papel
}

// Gestor global: SOMENTE o ADMIN faz todas as alterações (contas, configurações, igreja).
// PASTOR é um papel de acompanhamento: vê tudo, edita louvores e mexe nas escalas,
// mas NÃO mexe em configurações/contas. LIDER_LOUVOR cuida só do louvor.
export const ehAdmin = (c: Contexto) => c.papelGlobal === "ADMIN";
export const ehGestor = ehAdmin;
export const ehPastor = (c: Contexto) => c.papelGlobal === "PASTOR";
export const ehGestorOuPastor = (c: Contexto) => ehAdmin(c) || ehPastor(c);
// Intermediário de louvor: edita louvores e mexe nas escalas de louvor (não é gestor).
export const ehLiderLouvor = (c: Contexto) => c.papelGlobal === "LIDER_LOUVOR";
export const ehLiderDe = (c: Contexto, grupoId: string) => c.grupos[grupoId] === "LIDER";
export const ehLiderDeAlgum = (c: Contexto) => Object.values(c.grupos).includes("LIDER");
export const gruposLiderados = (c: Contexto) =>
  Object.entries(c.grupos).filter(([, papel]) => papel === "LIDER").map(([grupoId]) => grupoId);
export const areasCoordenadas = (c: Contexto) =>
  Object.entries(c.areas).filter(([, papel]) => papel === "COORDENADOR").map(([areaId]) => areaId);
export const ehCoordenadorDe = (c: Contexto, areaId: string) => c.areas[areaId] === "COORDENADOR";

// Admin: usuários, áreas, grupos, modelos, regras, convites.
export const podeAdministrar = (c: Contexto) => ehAdmin(c);

// Louvor: ADMIN, PASTOR e LIDER_LOUVOR cadastram/editam louvores, atribuem grupos
// de louvor e importam em lote. Líder de grupo monta repertório, mas não edita o cadastro.
export const podeGerirMusica = (c: Contexto) => ehAdmin(c) || ehPastor(c) || ehLiderLouvor(c);
export const podeCadastrarMusica = podeGerirMusica;
export const podeMontarRepertorio = (c: Contexto, grupoIds: string[]) =>
  ehAdmin(c) || ehPastor(c) || grupoIds.some((g) => ehLiderDe(c, g)) || (ehLiderLouvor(c) && grupoIds.length > 0);
export const podeEscalarLouvor = podeMontarRepertorio;

// Coordenador de área: escala as pessoas da sua área e ativa vagas opcionais (ex.: projeção na sexta).
export const podeEscalarArea = (c: Contexto, areaId: string) => ehAdmin(c) || ehPastor(c) || ehCoordenadorDe(c, areaId);
export const podeAtivarVagaOpcional = podeEscalarArea;

// Confirmar/recusar escala: somente o próprio escalado (nem o admin).
export const podeResponderEscala = (c: Contexto, escala: { usuarioId: string }) => escala.usuarioId === c.id;

export function exigir(ok: boolean, mensagem = "Você não tem permissão para isso."): void {
  if (!ok) throw new HttpError(403, mensagem);
}
