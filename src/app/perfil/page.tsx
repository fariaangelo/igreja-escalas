"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, cartao, tituloSecao, selo, rotuloPapel, ehGestorPapel } from "@/lib/ui";

type Usuario = {
  id: string; nome: string; email: string; apelido: string | null; telefone: string | null;
  papelGlobal: string; deveTrocarSenha?: boolean;
};
type Form = { nome: string; email: string; apelido: string; telefone: string };

const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const avisoAten = "rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800";

export default function Perfil() {
  const [usuario, setUsuario] = useState<Usuario>();
  const [form, setForm] = useState<Form>({ nome: "", email: "", apelido: "", telefone: "" });
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [novaSenha2, setNovaSenha2] = useState("");

  useEffect(() => {
    fetchApi("/api/auth/me").then(async (r) => {
      if (r.status === 401) return void (window.location.href = "/login");
      const j = await r.json().catch(() => ({}));
      const u = j.usuario as Usuario | undefined;
      if (!u) return;
      setUsuario(u);
      setForm({ nome: u.nome ?? "", email: u.email ?? "", apelido: u.apelido ?? "", telefone: u.telefone ?? "" });
    });
  }, []);

  async function salvarDados() {
    if (form.nome.trim().length < 2) { setOk(false); setMsg("Informe o nome."); return; }
    if (!form.email.includes("@")) { setOk(false); setMsg("Informe um e-mail válido."); return; }
    setSalvando(true);
    try {
      const r = await fetchApi("/api/auth/perfil", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: form.nome.trim(), email: form.email.trim(),
          apelido: form.apelido.trim() || null, telefone: form.telefone.trim() || null,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setOk(false);
        setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar.");
        return;
      }
      setUsuario(j.usuario);
      setForm({ nome: j.usuario.nome, email: j.usuario.email, apelido: j.usuario.apelido ?? "", telefone: j.usuario.telefone ?? "" });
      setOk(true); setMsg("Dados atualizados.");
    } finally { setSalvando(false); }
  }

  async function trocarSenha() {
    if (novaSenha !== novaSenha2) { setOk(false); setMsg("A nova senha e a confirmação não conferem."); return; }
    const r = await postJson("/api/auth/trocar-senha", { senhaAtual, novaSenha });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível trocar a senha."); return; }
    setSenhaAtual(""); setNovaSenha(""); setNovaSenha2("");
    setUsuario((u) => (u ? { ...u, deveTrocarSenha: false } : u));
    setOk(true); setMsg("Senha alterada com sucesso.");
  }

  const campoTexto = (chave: keyof Form, rotuloCampo: string, placeholder: string, dica?: string) => (
    <div>
      <label className={rotulo} htmlFor={`perfil-${chave}`}>{rotuloCampo}</label>
      <input id={`perfil-${chave}`} className={campo} placeholder={placeholder} value={form[chave]}
        onChange={(e) => setForm({ ...form, [chave]: e.target.value })} />
      {dica && <p className="mt-1 text-sm text-gray-500">{dica}</p>}
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-[#1e3a8a]">Meu perfil</h1>
      {usuario?.deveTrocarSenha && (
        <p className={avisoAten}>Você entrou com uma senha temporária: troque a senha abaixo antes de salvar os dados.</p>
      )}
      {msg && <p role={ok ? "status" : "alert"} className={ok ? avisoOk : avisoErro}>{msg}</p>}

      <section className={`${cartao} space-y-3`}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={tituloSecao}>Dados pessoais</h2>
          {usuario && (
            <span className={`${selo} ${usuario.papelGlobal === "PASTOR" ? "bg-violet-100 text-violet-800" : ehGestorPapel(usuario.papelGlobal) ? "bg-indigo-100 text-indigo-800" : "bg-gray-200 text-gray-700"}`}>
              {rotuloPapel(usuario.papelGlobal)}
            </span>
          )}
        </div>
        {campoTexto("nome", "Nome completo", "Seu nome")}
        {campoTexto("email", "E-mail (login)", "voce@exemplo.com", "Você também pode entrar com apelido ou telefone — ver abaixo.")}
        {campoTexto("apelido", "Apelido (login)", "@seu.apelido", "3 a 30 letras, números, ponto, hífen ou underline. Sem espaços.")}
        {campoTexto("telefone", "Telefone (login)", "(11) 99999-0000", "Com DDD. Pode ser usado para entrar no app.")}
        <button className={botao} disabled={salvando || !usuario} onClick={() => void salvarDados()}>
          {salvando ? "Salvando…" : "Salvar meus dados"}
        </button>
      </section>

      <section className={`${cartao} space-y-3`}>
        <h2 className={tituloSecao}>Alterar senha</h2>
        <div>
          <label className={rotulo} htmlFor="perfil-senha-atual">Senha atual</label>
          <SenhaInput id="perfil-senha-atual" autoComplete="current-password" placeholder="Senha atual"
            value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={rotulo} htmlFor="perfil-senha-nova">Nova senha</label>
            <SenhaInput id="perfil-senha-nova" autoComplete="new-password" placeholder="Mínimo 8 caracteres"
              value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="perfil-senha-nova2">Repita a nova senha</label>
            <SenhaInput id="perfil-senha-nova2" autoComplete="new-password" placeholder="Repita a nova senha"
              value={novaSenha2} onChange={(e) => setNovaSenha2(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void trocarSenha()} />
          </div>
        </div>
        <button className={botao} onClick={() => void trocarSenha()}>Alterar senha</button>
      </section>
    </main>
  );
}
