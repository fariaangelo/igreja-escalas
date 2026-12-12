"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { limparCacheOffline } from "@/lib/offline";
import { botao, botaoSecundario, cartao, selo, rotuloPapel, ehGestorPapel, comBase } from "@/lib/ui";
import AvisoConfirmacao from "./AvisoConfirmacao";

type Usuario = {
  nome: string; email: string; papelGlobal: string; deveTrocarSenha?: boolean;
  grupos?: Record<string, string>; areas?: Record<string, string>;
};

const recursos = [
  {
    icone: "🗓️",
    cor: "bg-indigo-100",
    titulo: "Escalas dos cultos",
    desc: "Veja em quais cultos você serve, quem está em cada função e confirme presença pelo celular.",
  },
  {
    icone: "🎵",
    cor: "bg-violet-100",
    titulo: "Repertório com letra e cifra",
    desc: "Cada culto com os louvores do seu grupo, em ordem, para ensaiar em casa ou no ensaio.",
  },
  {
    icone: "✅",
    cor: "bg-emerald-100",
    titulo: "Confirmação e ausências",
    desc: "Confirme ou recuse a escala e avise férias e indisponibilidades para não ser escalado.",
  },
  {
    icone: "👥",
    cor: "bg-amber-100",
    titulo: "Equipe integrada",
    desc: "Músicos, líderes, coordenação e administração usando a mesma agenda da igreja.",
  },
];

export default function Home() {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);

  useEffect(() => {
    // Instalação nova (nenhuma igreja cadastrada): direto para o cadastro da igreja.
    fetchApi("/api/setup").then(async (r) => {
      if (r.ok && (await r.json()).precisaSetup) window.location.href = comBase("/setup");
    }).catch(() => {});
    fetchApi("/api/auth/me").then(async (r) => setUsuario(r.ok ? (await r.json()).usuario : null));
  }, []);

  async function sair() {
    await postJson("/api/auth/logout", {});
    await limparCacheOffline();
    // Recarrega para o menu superior perceber que a sessão terminou.
    window.location.href = comBase("/");
  }

  const itens = [
    { href: "/escalas", titulo: "Escalas", desc: "Cultos do mês, quem está escalado e suas confirmações." },
    { href: "/minhas-escalas", titulo: "Minhas escalas", desc: "Seus próximos cultos e os louvores de cada um, para ensaiar." },
    { href: "/musicas", titulo: "Louvores", desc: "Repertório, cifras, letras, tom e links dos louvores." },
    { href: "/mais-usadas", titulo: "Louvores mais utilizados", desc: "Ranking dos louvores mais usados nos cultos." },
    { href: "/indisponibilidades", titulo: "Minhas indisponibilidades", desc: "Férias e ausências: nesses dias você não é escalado." },
    ...(usuario && ehGestorPapel(usuario.papelGlobal)
      ? [
          { href: "/membros", titulo: "Membros", desc: "Cadastrar pessoas, convites e acessos ao aplicativo." },
          { href: "/config", titulo: "Configurações", desc: "Cultos, ministérios, funções, grupos e pessoas." },
        ]
      : usuario && (usuario.papelGlobal === "PASTOR" || usuario.papelGlobal === "LIDER_LOUVOR" || Object.values(usuario.grupos ?? {}).includes("LIDER") || Object.values(usuario.areas ?? {}).includes("COORDENADOR"))
        ? [{ href: "/config", titulo: "Configurações", desc: "Suas funções, grupos que você lidera e escalas de louvor." }]
        : []),
  ];

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      {usuario === undefined && <p className={cartao}>Carregando…</p>}

      {usuario === null && (
        <>
          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 px-5 py-8 text-white shadow-lg sm:px-8 sm:py-10">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
              Organização dos cultos
            </span>
            <h1 className="mt-3 max-w-2xl text-2xl font-bold leading-tight sm:text-3xl">
              Os cultos, as escalas e os louvores da igreja em um só lugar.
            </h1>
            <p className="mt-3 max-w-2xl text-indigo-100">
              Organize quem serve em cada culto, confirme presença e ensaie os louvores com letra e cifra —
              direto do celular.
            </p>
            <a href={comBase("/login")}
              className="mt-5 inline-block rounded-lg bg-white px-5 py-2.5 font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50">
              Entrar no app
            </a>
            <p className="mt-3 text-xs text-indigo-200">Acesso restrito aos membros e à equipe da igreja.</p>
          </section>

          <section className="grid gap-3 sm:grid-cols-2" aria-label="O que o aplicativo faz">
            {recursos.map((r) => (
              <div key={r.titulo} className={`${cartao} flex gap-3`}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${r.cor}`} aria-hidden>
                  {r.icone}
                </span>
                <span>
                  <strong className="block text-[#1e3a8a]">{r.titulo}</strong>
                  <span className="mt-0.5 block text-sm text-gray-600">{r.desc}</span>
                </span>
              </div>
            ))}
          </section>

          <section className={`${cartao} space-y-3`}>
            <h2 className="text-lg font-bold text-[#1e3a8a]">Como funciona</h2>
            <ol className="grid gap-3 sm:grid-cols-3">
              {[
                ["1", "Receba o convite", "A administração envia um link pelo WhatsApp ou e-mail."],
                ["2", "Crie sua conta", "Você define sua senha e entra pelo celular."],
                ["3", "Acompanhe e confirme", "Veja seus cultos, confirme presença e ensaie os louvores."],
              ].map(([n, titulo, desc]) => (
                <li key={n} className="flex gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800">{n}</span>
                  <span>
                    <strong className="block text-sm">{titulo}</strong>
                    <span className="block text-sm text-gray-600">{desc}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="border-t border-gray-100 pt-3">
              <a href={comBase("/login")} className={`${botao} inline-block`}>Entrar no app</a>
            </div>
          </section>
        </>
      )}

      {usuario && (
        <>
          <p className="flex flex-wrap items-center gap-2">
            Olá, <strong>{usuario.nome}</strong>
            <span className={`${selo} ${usuario.papelGlobal === "PASTOR" ? "bg-violet-100 text-violet-800" : ehGestorPapel(usuario.papelGlobal) ? "bg-indigo-100 text-indigo-800" : "bg-gray-200 text-gray-700"}`}>
              {rotuloPapel(usuario.papelGlobal)}
            </span>
          </p>
          {usuario.deveTrocarSenha && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800">
              Você ainda está com a senha temporária.{" "}
              <a className="underline" href={comBase("/trocar-senha")}>Trocar minha senha</a>
            </p>
          )}
          <AvisoConfirmacao />
          <nav className="grid gap-3 sm:grid-cols-2" aria-label="Menu principal">
            {itens.map((i) => (
              <a key={i.href} href={comBase(i.href)}
                className={`${cartao} group block transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md`}>
                <span className="flex items-center justify-between font-bold text-[#1e3a8a]">
                  {i.titulo} <span aria-hidden className="transition group-hover:translate-x-1">→</span>
                </span>
                <span className="mt-1 block text-sm font-normal text-gray-600">{i.desc}</span>
              </a>
            ))}
          </nav>
          <button onClick={sair} className={botaoSecundario}>Sair</button>
        </>
      )}
    </main>
  );
}
