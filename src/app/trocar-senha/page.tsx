"use client";
import { useState } from "react";
import { postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, cartao, comBase } from "@/lib/ui";

const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";

// Para onde o servidor manda quem entrou com a senha temporária do administrador
// (403 TROCA_SENHA_OBRIGATORIA) — ver exigirUsuario em src/server/auth/session.ts.
export default function TrocarSenha() {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [nova2, setNova2] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    setErro("");
    if (!atual) return setErro("Informe a senha temporária que você recebeu.");
    if (nova !== nova2) return setErro("A nova senha e a confirmação não conferem.");
    setEnviando(true);
    try {
      const r = await postJson("/api/auth/trocar-senha", { senhaAtual: atual, novaSenha: nova });
      if (r.ok) window.location.href = comBase("/");
      else {
        const j = await r.json().catch(() => ({}));
        setErro(j.erro ?? "Não foi possível trocar a senha.");
      }
    } finally { setEnviando(false); }
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-xl font-bold">Trocar senha</h1>
      <p className={cartao}>
        Você entrou com uma <strong>senha temporária</strong>. Por segurança, defina agora a sua
        senha pessoal para continuar usando o aplicativo.
      </p>
      <div>
        <label className={rotulo} htmlFor="ts-atual">Senha temporária (atual)</label>
        <SenhaInput id="ts-atual" autoComplete="current-password"
          placeholder="A que o administrador passou para você"
          value={atual} onChange={(e) => setAtual(e.target.value)} />
      </div>
      <div>
        <label className={rotulo} htmlFor="ts-nova">Nova senha</label>
        <SenhaInput id="ts-nova" autoComplete="new-password"
          placeholder="Mínimo 12 caracteres" value={nova} onChange={(e) => setNova(e.target.value)} />
      </div>
      <div>
        <label className={rotulo} htmlFor="ts-nova2">Repita a nova senha</label>
        <SenhaInput id="ts-nova2" autoComplete="new-password"
          placeholder="Repita a nova senha" value={nova2} onChange={(e) => setNova2(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void salvar()} />
      </div>
      {erro && <p role="alert" className={avisoErro}>{erro}</p>}
      <button onClick={() => void salvar()} disabled={enviando} className={`${botao} w-full py-3 text-base`}>
        {enviando ? "Salvando…" : "Salvar nova senha e entrar"}
      </button>
    </main>
  );
}
