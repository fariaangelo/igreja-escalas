"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, cartao, comBase } from "@/lib/ui";

const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";

// Primeiro acesso de uma instalação nova: cadastrar a igreja + o primeiro administrador.
// Se já houver igreja (a instalação atual), esta tela só avisa e manda para o login.
export default function Setup() {
  const [estado, setEstado] = useState<"carregando" | "precisa" | "ja-existe" | "erro">("carregando");
  const [igrejaNome, setIgrejaNome] = useState("");
  const [nomeAdmin, setNomeAdmin] = useState("");
  const [email, setEmail] = useState("");
  const [apelido, setApelido] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetchApi("/api/setup")
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const j = await r.json();
        setEstado(j.precisaSetup ? "precisa" : "ja-existe");
      })
      .catch(() => setEstado("erro"));
  }, []);

  async function cadastrar() {
    setMsg("");
    if (igrejaNome.trim().length < 2) return setMsg("Informe o nome da igreja.");
    if (nomeAdmin.trim().length < 2) return setMsg("Informe o seu nome.");
    if (!email.includes("@")) return setMsg("Informe um e-mail válido.");
    if (senha !== senha2) return setMsg("As senhas não conferem.");
    setEnviando(true);
    try {
      const r = await fetchApi("/api/setup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ igrejaNome: igrejaNome.trim(), nomeAdmin: nomeAdmin.trim(), email: email.trim(), apelido: apelido.trim() || undefined, senha }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível cadastrar a igreja.");
        return;
      }
      // Cadastrado: entra direto como administrador.
      const login = await postJson("/api/auth/login", { email: email.trim(), senha });
      if (login.ok) window.location.href = comBase("/");
      else {
        setOk(true);
        setMsg("Igreja cadastrada com sucesso. Faça login para continuar.");
      }
    } catch {
      setMsg("Não foi possível cadastrar. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-xl font-bold">Cadastrar igreja</h1>

      {estado === "carregando" && <p className={cartao}>Verificando…</p>}
      {estado === "erro" && (
        <p className={cartao}>
          Não foi possível verificar esta instalação agora. Se a sua igreja já foi cadastrada,{" "}
          <a className="font-semibold text-indigo-700 underline" href={comBase("/login")}>faça login</a>.
        </p>
      )}
      {estado === "ja-existe" && (
        <p className={cartao}>
          Esta instalação já tem uma igreja cadastrada.{" "}
          <a className="font-semibold text-indigo-700 underline" href={comBase("/login")}>Faça login</a> para continuar;
          o nome e a logomarca podem ser ajustados em Configurações.
        </p>
      )}

      {estado === "precisa" && (
        <>
          <p className="text-gray-600">
            Primeiro acesso: cadastre a sua igreja e crie a conta do primeiro administrador.
            Depois é só configurar cultos, funções e escalas em Configurações.
          </p>
          {msg && <p role={ok ? "status" : "alert"} className={ok ? avisoOk : avisoErro}>{msg}</p>}
          <div>
            <label className={rotulo} htmlFor="setup-igreja">Nome da igreja</label>
            <input id="setup-igreja" className={campo} placeholder="Ex.: Igreja Evangélica Vida Nova"
              value={igrejaNome} onChange={(e) => setIgrejaNome(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="setup-nome">Seu nome (administrador)</label>
            <input id="setup-nome" className={campo} autoComplete="name" placeholder="Nome completo"
              value={nomeAdmin} onChange={(e) => setNomeAdmin(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="setup-email">Seu e-mail</label>
            <input id="setup-email" className={campo} type="email" autoComplete="email" placeholder="voce@igreja.org"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="setup-apelido">Apelido para login (opcional)</label>
            <input id="setup-apelido" className={campo} placeholder="@seu.apelido"
              value={apelido} onChange={(e) => setApelido(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="setup-senha">Senha do administrador</label>
            <SenhaInput id="setup-senha" autoComplete="new-password"
              placeholder="Mínimo 12 caracteres" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="setup-senha2">Repita a senha</label>
            <SenhaInput id="setup-senha2" autoComplete="new-password"
              placeholder="Repita a senha" value={senha2} onChange={(e) => setSenha2(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void cadastrar()} />
          </div>
          <button onClick={() => void cadastrar()} disabled={enviando} className={`${botao} w-full py-3 text-base`}>
            {enviando ? "Cadastrando…" : "Cadastrar igreja e entrar"}
          </button>
          <p className="text-center text-sm text-gray-600">
            Já tem conta? <a className="font-semibold text-indigo-700 underline" href={comBase("/login")}>Entrar</a>
          </p>
        </>
      )}
    </main>
  );
}
