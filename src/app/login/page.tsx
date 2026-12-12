"use client";
import { useEffect, useState } from "react";
import { postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, comBase } from "@/lib/ui";

const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoAten = "rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-900";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [msgReenvio, setMsgReenvio] = useState("");
  const [precisaConfirmar, setPrecisaConfirmar] = useState(false);
  const [emailReenvio, setEmailReenvio] = useState("");
  const [etapa, setEtapa] = useState<"senha" | "mfa">("senha");
  const [mfaToken, setMfaToken] = useState("");
  const [codigoMfa, setCodigoMfa] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("contaExcluida"))
      setMsg("Sua conta foi excluída. Se quiser voltar, peça um novo convite à administração.");
  }, []);

  async function entrar() {
    setErro("");
    setMsgReenvio("");
    setPrecisaConfirmar(false);
    const r = await postJson("/api/auth/login", { identificador: email.trim(), senha });
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      if (j.mfaRequired) {
        setMfaToken(j.mfaToken ?? "");
        setCodigoMfa("");
        setEtapa("mfa");
        return;
      }
      window.location.href = comBase(j.usuario?.deveTrocarSenha ? "/trocar-senha" : "/");
    } else {
      const j = await r.json().catch(() => ({}));
      setErro(j.erro ?? "Não foi possível entrar.");
      if (j.codigo === "EMAIL_NAO_CONFIRMADO") {
        setPrecisaConfirmar(true);
        setEmailReenvio(email.includes("@") ? email.trim() : "");
      }
    }
  }

  async function reenviarConfirmacao() {
    setMsgReenvio("");
    if (!emailReenvio.includes("@")) return setMsgReenvio("Informe o e-mail da conta para reenviar.");
    const r = await postJson("/api/auth/confirmar-email/reenviar", { email: emailReenvio.trim() });
    const j = await r.json().catch(() => ({}));
    setMsgReenvio(r.ok ? j.mensagem : (j.erro ?? "Não foi possível reenviar agora."));
  }

  async function verificarMfa() {
    setErro("");
    const r = await postJson("/api/auth/mfa/verificar", { mfaToken, codigo: codigoMfa.trim() });
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      window.location.href = comBase(j.usuario?.deveTrocarSenha ? "/trocar-senha" : "/");
    } else setErro((await r.json()).erro ?? "Código inválido.");
  }

  async function esqueci() {
    setErro("");
    if (!email.includes("@")) return setErro("Para redefinir a senha, digite seu e-mail no campo acima.");
    const r = await postJson("/api/auth/esqueci-senha", { email });
    setMsg(r.ok ? (await r.json()).mensagem : "Não foi possível enviar.");
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-xl font-bold">Entrar</h1>
      {erro && <p role="alert" className={avisoErro}>{erro}</p>}
      {msg && <p role="status" className={avisoOk}>{msg}</p>}

      {precisaConfirmar && (
        <div className={`${avisoAten} space-y-2`}>
          <p>Confirme seu e-mail para liberar o acesso. Se o link não chegou, reenvie abaixo.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className={campo} type="email" autoComplete="email" placeholder="voce@igreja.com.br"
              aria-label="E-mail para reenviar a confirmação"
              value={emailReenvio} onChange={(e) => setEmailReenvio(e.target.value)} />
            <button className={botao} onClick={() => void reenviarConfirmacao()}>Reenviar link</button>
          </div>
          {msgReenvio && <p className="text-sm font-semibold">{msgReenvio}</p>}
        </div>
      )}

      {etapa === "senha" ? (
        <>
          <div>
            <label className={rotulo} htmlFor="login-email">E-mail, apelido ou telefone</label>
            <input id="login-email" className={campo} type="text" autoComplete="username" placeholder="voce@igreja.com.br, @apelido ou (11) 99999-0000"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="login-senha">Senha</label>
            <SenhaInput id="login-senha" autoComplete="current-password" placeholder="Sua senha"
              value={senha} onChange={(e) => setSenha(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void entrar()} />
          </div>
          <button onClick={() => void entrar()} className={`${botao} w-full py-3 text-base`}>Entrar</button>
          <button onClick={() => void esqueci()} className="w-full p-2 font-semibold text-indigo-700 underline">Esqueci minha senha</button>
          <p className="text-center text-sm text-gray-600">
            Primeiro acesso da sua igreja?{" "}
            <a className="font-semibold text-indigo-700 underline" href={comBase("/setup")}>Cadastrar igreja</a>
          </p>
        </>
      ) : (
        <>
          <p className="text-gray-600">
            Senha conferida. Digite o código de <strong>6 dígitos</strong> do aplicativo autenticador —
            ou um dos seus códigos de recuperação.
          </p>
          <div>
            <label className={rotulo} htmlFor="login-mfa">Código de verificação</label>
            <input id="login-mfa" className={campo} inputMode="text" autoComplete="one-time-code"
              placeholder="Ex.: 123456" value={codigoMfa} onChange={(e) => setCodigoMfa(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void verificarMfa()} />
          </div>
          <button onClick={() => void verificarMfa()} className={`${botao} w-full py-3 text-base`}>Verificar e entrar</button>
          <button onClick={() => { setEtapa("senha"); setErro(""); }}
            className="w-full p-2 font-semibold text-indigo-700 underline">
            Voltar
          </button>
        </>
      )}
    </main>
  );
}
