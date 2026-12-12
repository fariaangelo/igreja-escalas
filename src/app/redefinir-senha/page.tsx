"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, comBase } from "@/lib/ui";

export default function RedefinirSenha() {
  const token = useSearchParams().get("token") ?? "";
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);

  async function salvar() {
    setErro("");
    if (senha !== senha2) return setErro("As senhas não conferem.");
    const r = await postJson("/api/auth/redefinir-senha", { token, senha });
    if (r.ok) setOk(true);
    else setErro((await r.json()).erro ?? "Não foi possível redefinir.");
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-xl font-bold">Nova senha</h1>
      {ok ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800">
          Senha alterada. <a className="text-indigo-700 underline" href={comBase("/login")}>Entrar</a>
        </p>
      ) : (
        <>
          <div>
            <label className={rotulo} htmlFor="nova-senha">Nova senha</label>
            <SenhaInput id="nova-senha" autoComplete="new-password" placeholder="Nova senha"
              value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="nova-senha2">Repita a nova senha</label>
            <SenhaInput id="nova-senha2" autoComplete="new-password" placeholder="Repita a senha"
              value={senha2} onChange={(e) => setSenha2(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void salvar()} />
          </div>
          {erro && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800">{erro}</p>}
          <button onClick={() => void salvar()} className={`${botao} w-full py-3 text-base`}>Salvar nova senha</button>
        </>
      )}
    </main>
  );
}
