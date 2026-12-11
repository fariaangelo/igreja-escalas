"use client";
import { useState } from "react";
import { postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, comBase } from "@/lib/ui";

const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");

  async function entrar() {
    setErro("");
    const r = await postJson("/api/auth/login", { identificador: email.trim(), senha });
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      window.location.href = comBase(j.usuario?.deveTrocarSenha ? "/trocar-senha" : "/");
    } else setErro((await r.json()).erro ?? "Não foi possível entrar.");
  }

  async function esqueci() {
    setErro("");
    if (!email.includes("@")) return setErro("Para redefinir a senha, digite seu e-mail no campo acima.");
    const r = await postJson("/api/auth/esqueci-senha", { email });
    setMsg(r.ok ? (await r.json()).mensagem : "Não foi possível enviar.");
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-2xl font-bold">Entrar</h1>
      <div>
        <label className={rotulo} htmlFor="login-email">E-mail, apelido ou telefone</label>
        <input id="login-email" className={campo} type="text" autoComplete="username" placeholder="voce@exemplo.com, @apelido ou (11) 99999-0000"
          value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className={rotulo} htmlFor="login-senha">Senha</label>
        <SenhaInput id="login-senha" autoComplete="current-password" placeholder="Sua senha"
          value={senha} onChange={(e) => setSenha(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && entrar()} />
      </div>
      {erro && <p role="alert" className={avisoErro}>{erro}</p>}
      {msg && <p role="status" className={avisoOk}>{msg}</p>}
      <button onClick={() => void entrar()} className={`${botao} w-full py-3 text-lg`}>Entrar</button>
      <button onClick={() => void esqueci()} className="w-full p-2 font-semibold text-indigo-700 underline">Esqueci minha senha</button>
      <p className="text-center text-sm text-gray-600">
        Primeiro acesso da sua igreja?{" "}
        <a className="font-semibold text-indigo-700 underline" href={comBase("/setup")}>Cadastrar igreja</a>
      </p>
    </main>
  );
}
