"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ehGestorPapel, comBase, BASE_PATH } from "@/lib/ui";
import { fetchApi, postJson } from "@/lib/api-client";
import { limparCacheOffline } from "@/lib/offline";

type Perfil = { nome?: string; gestor: boolean; liderOuCoordenador: boolean } | null;
type Igreja = { nome: string; temLogo: boolean } | null;

const icone = {
  className: "h-6 w-6",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
} as const;

function IconeInicio() {
  return <svg {...icone}><path strokeLinecap="round" strokeLinejoin="round" d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1V10Z" /></svg>;
}
function IconeEscalas() {
  return <svg {...icone}><path strokeLinecap="round" strokeLinejoin="round" d="M6 3v3m12-3v3M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8Zm0 4h16" /></svg>;
}
function IconeMinhas() {
  return <svg {...icone}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h10a1 1 0 0 1 0-2H8V6h2m3 0h4a1 1 0 0 1 1 1v3m-8 5 2 2 4-4" /></svg>;
}
function IconeLouvor() {
  return <svg {...icone}><path strokeLinecap="round" strokeLinejoin="round" d="M9 18V5l10-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10-1a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>;
}
function IconeMenu() {
  return <svg {...icone}><path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" /></svg>;
}
function IconeSol() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
function IconeLua() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

// Cabeçalho do app. No mobile: barra compacta (logo + tema + avatar) e navegação
// inferior fixa com os 4 destinos principais; o avatar abre o menu lateral com
// todos os itens. No desktop, os mesmos itens aparecem em pills abaixo do logo.
export default function MenuPrincipal({ igreja, nome }: { igreja: Igreja; nome: string }) {
  const pathnameRaw = usePathname();
  // usePathname pode vir com o subcaminho do deploy (/escala); normaliza para comparar com as rotas.
  const pathname = BASE_PATH && pathnameRaw.startsWith(`${BASE_PATH}/`)
    ? pathnameRaw.slice(BASE_PATH.length) || "/"
    : pathnameRaw;
  const [perfil, setPerfil] = useState<Perfil>(null);
  const [bloqueado, setBloqueado] = useState(false);
  const [escuro, setEscuro] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    setEscuro(document.documentElement.classList.contains("dark"));
    fetchApi("/api/auth/me")
      .then(async (r) => {
        if (!r.ok) return;
        const j = await r.json();
        const u = j.usuario;
        if (!u) return;
        if (u.deveTrocarSenha) { setBloqueado(true); return; }
        setPerfil({
          nome: u.nome ?? "",
          gestor: ehGestorPapel(u.papelGlobal ?? ""),
          liderOuCoordenador:
            u.papelGlobal === "PASTOR" ||
            Object.values(u.grupos ?? {}).includes("LIDER") ||
            Object.values(u.areas ?? {}).includes("COORDENADOR"),
        });
      })
      .catch(() => {})
      .finally(() => setCarregado(true));
  }, []);

  useEffect(() => {
    if (!menuAberto) return;
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuAberto(false); };
    document.addEventListener("keydown", aoTeclar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = "";
    };
  }, [menuAberto]);

  function alternarTema() {
    const novo = !escuro;
    setEscuro(novo);
    document.documentElement.classList.toggle("dark", novo);
    try { localStorage.setItem("tema", novo ? "escuro" : "claro"); } catch { /* sem localStorage */ }
  }

  async function sair() {
    setSaindo(true);
    try { await postJson("/api/auth/logout", {}); } catch { /* segue para o login mesmo assim */ }
    await limparCacheOffline();
    window.location.href = comBase("/login");
  }

  // Telas sem menu (login, convite, troca de senha) e quem está com senha temporária.
  const semMenu = bloqueado
    || pathname.startsWith("/login") || pathname.startsWith("/setup")
    || pathname.startsWith("/trocar-senha") || pathname.startsWith("/convite/")
    || pathname.startsWith("/convite-aberto/") || pathname.startsWith("/redefinir-senha");

  const ativo = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const principais = [
    { href: "/", texto: "Início", icone: <IconeInicio /> },
    { href: "/escalas", texto: "Escalas", icone: <IconeEscalas /> },
    { href: "/minhas-escalas", texto: "Minhas escalas", icone: <IconeMinhas /> },
    { href: "/musicas", texto: "Louvores", icone: <IconeLouvor /> },
  ];
  const secundarios = [
    { href: "/mais-usadas", texto: "Mais utilizadas" },
    { href: "/indisponibilidades", texto: "Indisponibilidades" },
    { href: "/perfil", texto: "Meu perfil" },
    ...(perfil?.gestor
      ? [
          { href: "/membros", texto: "Membros" },
          { href: "/config", texto: "Configurações" },
        ]
      : perfil?.liderOuCoordenador
        ? [{ href: "/config", texto: "Configurações" }]
        : []),
  ];
  const iniciais = (perfil?.nome ?? "")
    .trim().split(/\s+/).filter(Boolean)
    .slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  const linkDrawer = (href: string, texto: string) => (
    <a key={href} href={comBase(href)} onClick={() => setMenuAberto(false)}
      aria-current={ativo(href) ? "page" : undefined}
      className="menu-link flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition active:translate-y-px">
      {texto}
    </a>
  );

  return (
    <>
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-3 sm:px-4">
        <a href={comBase("/")} className="flex min-w-0 flex-1 items-center gap-3 font-bold">
          {igreja?.temLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={comBase("/api/logo")} alt="" className="h-10 w-auto max-w-36 shrink-0 rounded-lg bg-white p-1 object-contain" />
          )}
          <span className="truncate text-sm sm:text-base" title={igreja?.nome ?? nome}>{igreja?.nome ?? nome}</span>
        </a>
        {carregado && perfil && !semMenu && (
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button onClick={alternarTema}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25 active:translate-y-px"
              title={escuro ? "Tema claro" : "Tema escuro"}
              aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}>
              {escuro ? <IconeSol /> : <IconeLua />}
            </button>
            <button onClick={() => setMenuAberto(true)} aria-expanded={menuAberto} aria-label="Abrir menu"
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-white/15 p-2 text-sm font-bold text-white transition hover:bg-white/25 active:translate-y-px">
              {iniciais ? <span aria-hidden>{iniciais}</span> : <IconeMenu />}
            </button>
          </div>
        )}
      </div>

      {carregado && perfil && !semMenu && (
        <>
          {/* Desktop: mesmos destinos em pills, abaixo do logo. */}
          <nav aria-label="Menu principal" className="hidden border-t border-white/20 md:block">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
              {principais.map((i) => (
                <a key={i.href} href={comBase(i.href)}
                  aria-current={ativo(i.href) ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition active:translate-y-px ${
                    ativo(i.href) ? "bg-white text-indigo-900 shadow-sm" : "bg-white/15 text-white hover:bg-white/25"
                  }`}>
                  {i.texto}
                </a>
              ))}
              {secundarios.map((i) => (
                <a key={i.href} href={comBase(i.href)}
                  aria-current={ativo(i.href) ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition active:translate-y-px ${
                    ativo(i.href) ? "bg-white text-indigo-900 shadow-sm" : "bg-white/15 text-white hover:bg-white/25"
                  }`}>
                  {i.texto}
                </a>
              ))}
              <button onClick={() => void sair()} disabled={saindo}
                className="ml-auto inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-white/15 px-4 text-sm font-semibold text-white transition hover:bg-rose-600/80 active:translate-y-px disabled:opacity-50">
                {saindo ? "Saindo…" : "Sair"}
              </button>
            </div>
          </nav>

          {menuAberto && (
            <div className="fixed inset-0 z-50">
              <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/50" onClick={() => setMenuAberto(false)} />
              <aside className="menu-lateral absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col shadow-2xl"
                role="dialog" aria-modal="true" aria-label="Menu lateral">
                <div className="flex items-center justify-between px-4 py-3">
                  <strong className="menu-titulo">Menu</strong>
                  <button type="button" onClick={() => setMenuAberto(false)} aria-label="Fechar menu" autoFocus
                    className="menu-link flex min-h-11 min-w-11 items-center justify-center rounded-full text-xl leading-none transition active:translate-y-px">
                    ×
                  </button>
                </div>
                <nav className="flex flex-col gap-1 overflow-y-auto p-3" aria-label="Menu lateral">
                  {principais.map((i) => linkDrawer(i.href, i.texto))}
                  <div className="menu-divisor my-2 border-t" aria-hidden />
                  {secundarios.map((i) => linkDrawer(i.href, i.texto))}
                </nav>
                <div className="menu-divisor mt-auto border-t p-3">
                  <button onClick={() => void sair()} disabled={saindo}
                    className="menu-sair flex min-h-11 w-full items-center justify-center rounded-xl px-3 text-sm font-semibold transition active:translate-y-px disabled:opacity-50">
                    {saindo ? "Saindo…" : "Sair"}
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* Mobile: navegação inferior fixa, ao alcance do polegar. */}
          <nav aria-label="Navegação principal" className="nav-inferior fixed inset-x-0 bottom-0 z-30 md:hidden"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
            <div className="mx-auto grid max-w-lg grid-cols-4">
              {principais.map((i) => (
                <a key={i.href} href={comBase(i.href)}
                  aria-current={ativo(i.href) ? "page" : undefined}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold transition active:translate-y-px sm:text-[11px]">
                  {i.icone}
                  <span className="max-w-full text-center leading-tight">{i.texto}</span>
                </a>
              ))}
            </div>
          </nav>
        </>
      )}
    </>
  );
}
