"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ehGestorPapel, comBase, BASE_PATH } from "@/lib/ui";
import { fetchApi, postJson } from "@/lib/api-client";
import { limparCacheOffline } from "@/lib/offline";

type Perfil = { gestor: boolean; liderOuCoordenador: boolean } | null;

function IconeSol() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
function IconeLua() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

// Menu fixo de botões para trocar de tela (fica em todas as páginas do app).
// Itens conforme o perfil: gestor vê Membros/Configurações; líder/coordenador vêem
// Configurações; quem está com senha temporária não vê o menu (vai direto trocar a senha).
// No fim da fileira, o botão de tema claro/escuro (salvo no navegador).
export default function MenuPrincipal() {
  const pathnameRaw = usePathname();
  // usePathname pode vir com o subcaminho do deploy (/escala); normaliza para comparar com as rotas.
  const pathname = BASE_PATH && pathnameRaw.startsWith(`${BASE_PATH}/`)
    ? pathnameRaw.slice(BASE_PATH.length) || "/"
    : pathnameRaw;
  const [perfil, setPerfil] = useState<Perfil>(null);
  const [bloqueado, setBloqueado] = useState(false);
  const [escuro, setEscuro] = useState(false);
  const [saindo, setSaindo] = useState(false);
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

  if (bloqueado) return null;
  if (pathname.startsWith("/login") || pathname.startsWith("/setup")
    || pathname.startsWith("/trocar-senha") || pathname.startsWith("/convite/")
    || pathname.startsWith("/convite-aberto/")
    || pathname.startsWith("/redefinir-senha")) return null;
  // Antes do login não há menu de telas: a página inicial apresenta o app e o botão Entrar.
  if (!carregado || !perfil) return null;

  const itens: { href: string; texto: string; corAtiva: string }[] = [
    { href: "/", texto: "Início", corAtiva: "bg-white text-indigo-800 shadow-sm" },
    { href: "/escalas", texto: "Escalas", corAtiva: "bg-emerald-600 text-white shadow-sm" },
    { href: "/minhas-escalas", texto: "Minhas escalas", corAtiva: "bg-teal-600 text-white shadow-sm" },
    { href: "/musicas", texto: "Louvores", corAtiva: "bg-violet-600 text-white shadow-sm" },
    { href: "/mais-usadas", texto: "Mais utilizadas", corAtiva: "bg-amber-600 text-white shadow-sm" },
    { href: "/indisponibilidades", texto: "Indisponibilidades", corAtiva: "bg-sky-600 text-white shadow-sm" },
    { href: "/perfil", texto: "Meu perfil", corAtiva: "bg-cyan-600 text-white shadow-sm" },
    ...(perfil?.gestor
      ? [
          { href: "/membros", texto: "Membros", corAtiva: "bg-rose-600 text-white shadow-sm" },
          { href: "/config", texto: "Configurações", corAtiva: "bg-slate-800 text-white shadow-sm" },
        ]
      : perfil?.liderOuCoordenador
        ? [{ href: "/config", texto: "Configurações", corAtiva: "bg-slate-800 text-white shadow-sm" }]
        : []),
  ];

  const ativo = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav aria-label="Menu principal" className="border-t border-white/20">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-2 px-3 py-2 sm:px-4">
        {itens.map((i) => (
          <a key={i.href} href={comBase(i.href)}
            aria-current={ativo(i.href) ? "page" : undefined}
            className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold transition active:translate-y-px sm:text-sm ${
              ativo(i.href) ? i.corAtiva : "bg-white/15 text-white hover:bg-white/25"
            }`}>
            {i.texto}
          </a>
        ))}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {perfil && (
            <button onClick={() => void sair()} disabled={saindo}
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-white/15 px-4 text-xs font-semibold text-white transition hover:bg-rose-600/80 active:translate-y-px disabled:opacity-50 sm:text-sm">
              {saindo ? "Saindo…" : "Sair"}
            </button>
          )}
          <button onClick={alternarTema}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25 active:translate-y-px"
            title={escuro ? "Tema claro" : "Tema escuro"}
            aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}>
            {escuro ? <IconeSol /> : <IconeLua />}
          </button>
        </div>
      </div>
    </nav>
  );
}
