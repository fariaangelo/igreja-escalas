"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { botao, botaoSecundario, cartao, selo, rotuloPapel, ehGestorPapel, comBase } from "@/lib/ui";

type Usuario = {
  nome: string; email: string; papelGlobal: string; deveTrocarSenha?: boolean;
  grupos?: Record<string, string>; areas?: Record<string, string>;
};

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
    setUsuario(null);
  }

  const itens = [
    { href: "/escalas", titulo: "Escalas", desc: "Cultos do mês, quem está escalado e suas confirmações." },
    { href: "/minhas-escalas", titulo: "Minhas escalas", desc: "Seus próximos cultos e os louvores de cada um, para ensaiar." },
    { href: "/musicas", titulo: "Músicas", desc: "Repertório, cifras, letras, tom e links das músicas." },
    { href: "/mais-usadas", titulo: "Louvores mais utilizados", desc: "Ranking das músicas mais usadas nos cultos." },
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
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">Louvor &amp; Escalas</h1>
        <p className="mt-1 text-gray-600">Organização dos cultos, das escalas e das músicas da igreja.</p>
      </div>
      {usuario === undefined && <p className={cartao}>Carregando…</p>}
      {usuario === null && (
        <section className="space-y-3">
          <p>Entre com sua conta para ver suas escalas e confirmar presença nos cultos.</p>
          <a className={`${botao} inline-block w-full text-center sm:w-auto`} href={comBase("/login")}>Entrar</a>
          <p className="text-sm text-gray-600">
            Primeira vez nesta instalação?{" "}
            <a className="font-semibold text-indigo-700 underline" href={comBase("/setup")}>Cadastrar a igreja</a>
          </p>
        </section>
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
