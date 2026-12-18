"use client";
import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, botaoSecundario, cartao, tituloSecao, selo, comBase } from "@/lib/ui";

type Config = {
  clientId: string | null;
  temClientSecret: boolean;
  configurado: boolean;
  atualizadoEm: string | null;
};

const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";

export default function SpotifyConfigPage() {
  const [cfg, setCfg] = useState<Config>();
  const [f, setF] = useState({ clientId: "", clientSecret: "" });
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [testando, setTestando] = useState(false);

  useEffect(() => {
    fetchApi("/api/spotify-config").then(async (r) => {
      if (r.status === 401) return void (window.location.href = comBase("/login"));
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível carregar."); return; }
      setCfg(j);
      setF({ clientId: j.clientId ?? "", clientSecret: "" });
    });
  }, []);

  async function salvar() {
    const r = await fetchApi("/api/spotify-config", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: f.clientId.trim() || null,
        clientSecret: f.clientSecret.trim() ? f.clientSecret.trim() : undefined,
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setOk(false);
      setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar.");
      return;
    }
    setCfg(j);
    setF((ant) => ({ ...ant, clientSecret: "" }));
    setOk(true);
    setMsg("Configuração do Spotify salva.");
  }

  async function testar() {
    setTestando(true);
    const r = await fetchApi("/api/spotify-config", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setTestando(false);
    if (!r.ok) {
      setOk(false);
      setMsg(j.erro || "Não foi possível conectar ao Spotify.");
      return;
    }
    setOk(true);
    setMsg(j.exemplo
      ? `Conexão com o Spotify OK — teste: ${j.exemplo.titulo} · ${j.exemplo.artista}.`
      : "Conexão com o Spotify OK.");
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-indigo-900">Spotify (busca automática de links)</h1>
      <p className="text-gray-600">
        Credenciais de um aplicativo gratuito do Spotify usadas para o botão
        <strong> Buscar no Spotify</strong> no cadastro do louvor. Cada igreja usa as suas; o
        <strong> Client Secret</strong> fica criptografado no banco e nunca é exibido de volta.
      </p>
      {cfg?.configurado
        ? <p className={avisoOk}>Spotify configurado — a busca de links já está disponível para quem pode editar louvores.</p>
        : <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800">
            Spotify ainda não configurado — o botão “Buscar no Spotify” avisa que falta configurar.
          </p>}
      {msg && <p role={ok ? "status" : "alert"} className={ok ? avisoOk : avisoErro}>{msg}</p>}

      <section className={`${cartao} space-y-3`}>
        <h2 className={tituloSecao}>Como obter as credenciais (grátis)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700">
          <li>Acesse <a className="font-semibold text-indigo-700 underline" href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">developer.spotify.com/dashboard</a> e entre com sua conta Spotify.</li>
          <li>Clique em <strong>Create app</strong>: nome livre (ex.: Voluntia), descrição, Website e Redirect URI (ex.: <code>https://amaodedeus.com.br/escala</code>).</li>
          <li>Salve e abra <strong>Settings</strong> do app: copie o <strong>Client ID</strong> e clique em <strong>View client secret</strong> para copiar o <strong>Client Secret</strong>.</li>
          <li>Cole os dois abaixo e clique em <strong>Salvar configuração do Spotify</strong>; depois use <strong>Testar conexão</strong>.</li>
        </ol>
        <p className="text-sm text-gray-600">
          A busca usa somente leitura do catálogo (client credentials) — não acessa sua conta, playlists ou dados de usuários.
        </p>
      </section>

      <section className={`${cartao} space-y-3`}>
        <h2 className={tituloSecao}>Credenciais do aplicativo</h2>
        <div>
          <label className={rotulo} htmlFor="sp-client-id">Client ID</label>
          <input id="sp-client-id" className={campo} autoComplete="off" placeholder="32 caracteres do app no Spotify"
            value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })} />
        </div>
        <div>
          <label className={rotulo} htmlFor="sp-client-secret">
            Client Secret {cfg?.temClientSecret && <span className={`${selo} bg-emerald-100 text-emerald-800`}>chave salva</span>}
          </label>
          <SenhaInput id="sp-client-secret" autoComplete="off"
            placeholder={cfg?.temClientSecret ? "Deixe vazio para manter o atual" : "Client Secret do app"}
            value={f.clientSecret} onChange={(e) => setF({ ...f, clientSecret: e.target.value })} />
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button className={botao} onClick={() => void salvar()}>Salvar configuração do Spotify</button>
        <button className={botaoSecundario} disabled={testando || !cfg?.configurado} onClick={() => void testar()}>
          {testando ? "Testando…" : "Testar conexão"}
        </button>
      </div>
    </main>
  );
}
