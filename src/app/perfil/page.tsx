"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { emailDeTeste, MENSAGEM_EMAIL_REAL } from "@/lib/email";
import { campo, rotulo, botao, botaoSecundario, botaoPerigo, cartao, tituloSecao, selo, rotuloPapel, ehGestorPapel, comBase } from "@/lib/ui";
import { limparCacheOffline } from "@/lib/offline";

type Usuario = {
  id: string; nome: string; email: string; apelido: string | null; telefone: string | null;
  papelGlobal: string; deveTrocarSenha?: boolean; totpAtivo?: boolean; emailVerificado?: boolean;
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
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [codigoAtivacao, setCodigoAtivacao] = useState("");
  const [codigosRecuperacao, setCodigosRecuperacao] = useState<string[] | null>(null);
  const [senhaDesativar, setSenhaDesativar] = useState("");
  const [codigoDesativar, setCodigoDesativar] = useState("");
  const [senhaExcluir, setSenhaExcluir] = useState("");
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    fetchApi("/api/auth/me").then(async (r) => {
      if (r.status === 401) return void (window.location.href = comBase("/login"));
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
    if (form.email !== usuario?.email && emailDeTeste(form.email)) { setOk(false); setMsg(MENSAGEM_EMAIL_REAL); return; }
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
      setOk(true);
      if (j.usuario.emailVerificado === false)
        setMsg(j.usuario.confirmacaoEnviada === false
          ? "Dados atualizados, mas não foi possível enviar a confirmação agora. Peça ao administrador para reenviar."
          : "Dados atualizados. Enviamos um link de confirmação para o novo e-mail — confirme antes de sair da conta.");
      else setMsg("Dados atualizados.");
    } finally { setSalvando(false); }
  }

  async function excluirConta() {
    if (!window.confirm("Excluir permanentemente a sua conta?\n\nO acesso, as funções e os grupos serão removidos. Não dá para desfazer. Se você estiver em escalas ou regras, a exclusão é bloqueada.")) return;
    if (!senhaExcluir) { setOk(false); setMsg("Digite sua senha atual para excluir a conta."); return; }
    setExcluindo(true);
    try {
      const r = await fetchApi("/api/auth/perfil", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha: senhaExcluir }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setOk(false);
        setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível excluir a conta.");
        return;
      }
      await limparCacheOffline();
      window.location.href = `${comBase("/login")}?contaExcluida=1`;
    } finally { setExcluindo(false); }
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

  async function iniciarMfa() {
    const r = await postJson("/api/auth/mfa/setup", {});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível iniciar a ativação."); return; }
    setMfaSetup(j); setCodigosRecuperacao(null); setCodigoAtivacao("");
    setOk(true); setMsg("Adicione a chave ao seu aplicativo autenticador e confirme com o código de 6 dígitos.");
  }

  async function confirmarMfa() {
    const r = await postJson("/api/auth/mfa/confirmar", { codigo: codigoAtivacao.trim() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro ?? "Código inválido."); return; }
    setCodigosRecuperacao(j.codigosRecuperacao ?? []);
    setMfaSetup(null); setCodigoAtivacao("");
    setUsuario((u) => (u ? { ...u, totpAtivo: true } : u));
    setOk(true); setMsg("Verificação em duas etapas ativada. Guarde os códigos de recuperação!");
  }

  async function desativarMfa() {
    if (!window.confirm("Desativar a verificação em duas etapas? Sua conta ficará só com a senha.")) return;
    const r = await postJson("/api/auth/mfa/desativar", { senhaAtual: senhaDesativar, codigo: codigoDesativar.trim() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível desativar."); return; }
    setSenhaDesativar(""); setCodigoDesativar("");
    setUsuario((u) => (u ? { ...u, totpAtivo: false } : u));
    setOk(true); setMsg("Verificação em duas etapas desativada.");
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
      <h1 className="text-xl font-bold text-indigo-900">Meu perfil</h1>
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
          {usuario && usuario.emailVerificado === false && (
            <span className={`${selo} bg-amber-100 text-amber-800`}>e-mail não confirmado</span>
          )}
        </div>
        {campoTexto("nome", "Nome completo", "Seu nome")}
        {campoTexto("email", "E-mail (obrigatório, login)", "voce@igreja.com.br", "É por ele que você recupera a senha. Ao trocar, enviaremos um link de confirmação — o novo e-mail precisa ser real.")}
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
            <SenhaInput id="perfil-senha-nova" autoComplete="new-password" placeholder="Mínimo 12 caracteres"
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

      {usuario && (ehGestorPapel(usuario.papelGlobal) || usuario.papelGlobal === "PASTOR") && (
        <section className={`${cartao} space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={tituloSecao}>Verificação em duas etapas</h2>
            <span className={`${selo} ${usuario.totpAtivo ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-600"}`}>
              {usuario.totpAtivo ? "ativada" : "desativada"}
            </span>
          </div>
          <p className="text-gray-600">
            Para administrador/pastor: no login, além da senha o app pede um código de 6 dígitos
            do aplicativo autenticador (Google Authenticator, Authy etc.). Sem o código, a senha sozinha não entra.
          </p>

          {!usuario.totpAtivo && !mfaSetup && (
            <button className={botaoSecundario} onClick={() => void iniciarMfa()}>Ativar verificação em duas etapas</button>
          )}

          {mfaSetup && !usuario.totpAtivo && (
            <div className="space-y-3 rounded-xl bg-gray-50 p-3">
              <p className="text-sm text-gray-600">
                Adicione esta chave no aplicativo autenticador (ou escaneie o QR code dele a partir dela):
              </p>
              <p className="break-all font-mono text-sm font-bold">{mfaSetup.secret}</p>
              <p className="break-all text-xs text-gray-500">{mfaSetup.otpauthUrl}</p>
              <p className="text-sm text-gray-600">Depois digite o código de 6 dígitos gerado pelo aplicativo:</p>
              <div className="flex flex-wrap gap-2">
                <input className="w-44 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm" inputMode="numeric"
                  placeholder="123456" value={codigoAtivacao} onChange={(e) => setCodigoAtivacao(e.target.value)} aria-label="Código de confirmação" />
                <button className={botao} onClick={() => void confirmarMfa()}>Confirmar ativação</button>
              </div>
            </div>
          )}

          {codigosRecuperacao && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="font-semibold text-amber-900">Códigos de recuperação (guarde em local seguro — só aparecem agora):</p>
              <p className="font-mono text-sm">{codigosRecuperacao.join("  ·  ")}</p>
              <button className={botaoSecundario}
                onClick={() => { void navigator.clipboard?.writeText(codigosRecuperacao.join("\n")); setOk(true); setMsg("Códigos copiados."); }}>
                Copiar códigos
              </button>
              <p className="text-sm text-amber-800">Cada código serve uma vez, se você perder o celular. Sem eles e sem o aplicativo, o acesso fica bloqueado.</p>
            </div>
          )}

          {usuario.totpAtivo && (
            <div className="space-y-3 border-t border-gray-100 pt-3">
              <p className="text-sm text-gray-600">Para desativar, confirme sua senha atual e um código atual:</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={rotulo} htmlFor="mfa-senha-atual">Senha atual</label>
                  <SenhaInput id="mfa-senha-atual" autoComplete="current-password" placeholder="Sua senha"
                    value={senhaDesativar} onChange={(e) => setSenhaDesativar(e.target.value)} />
                </div>
                <div>
                  <label className={rotulo} htmlFor="mfa-codigo-off">Código do aplicativo</label>
                  <input id="mfa-codigo-off" className={campo} placeholder="123456" value={codigoDesativar}
                    onChange={(e) => setCodigoDesativar(e.target.value)} />
                </div>
              </div>
              <button className={botaoSecundario} onClick={() => void desativarMfa()}>Desativar verificação em duas etapas</button>
            </div>
          )}
        </section>
      )}

      {usuario && (
        <section className={`${cartao} space-y-3 border-red-200`}>
          <h2 className="text-lg font-bold text-red-800">Excluir minha conta</h2>
          <p className="text-sm text-gray-600">
            Remove permanentemente seu acesso, suas funções e seus grupos. Se você estiver em escalas ou regras
            de rodízio, peça ao administrador para remover esses vínculos antes. Esta ação não pode ser desfeita.
          </p>
          <div>
            <label className={rotulo} htmlFor="perfil-senha-excluir">Confirme sua senha atual</label>
            <SenhaInput id="perfil-senha-excluir" autoComplete="current-password" placeholder="Sua senha"
              value={senhaExcluir} onChange={(e) => setSenhaExcluir(e.target.value)} />
          </div>
          <button className={botaoPerigo} disabled={excluindo} onClick={() => void excluirConta()}>
            {excluindo ? "Excluindo…" : "Excluir permanentemente minha conta"}
          </button>
        </section>
      )}
    </main>
  );
}
