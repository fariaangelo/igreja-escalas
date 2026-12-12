"use client";
import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { campo, rotulo, botao, botaoSecundario, cartao, tituloSecao, selo, comBase } from "@/lib/ui";

type Config = {
  smtpHost: string | null; smtpPort: number; smtpSecure: boolean;
  smtpUser: string | null; smtpFrom: string | null; temSmtpPass: boolean;
  configurado: boolean;
};

const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";

// Atalhos de provedor: preenchem servidor/porta/SSL. A senha é a da conta
// (Gmail: senha de app; Outlook/Hotmail: senha de app ou OAuth, conforme a conta).
const PROVEDORES = {
  personalizado: null,
  gmail: { host: "smtp.gmail.com", porta: "587", secure: false },
  outlook: { host: "smtp-mail.outlook.com", porta: "587", secure: false },
} as const;
type Provedor = keyof typeof PROVEDORES;

export default function EmailConfig() {
  const [cfg, setCfg] = useState<Config>();
  const [provedor, setProvedor] = useState<Provedor>("personalizado");
  const [f, setF] = useState({
    smtpHost: "", smtpPort: "587", smtpSecure: false, smtpUser: "", smtpPass: "", smtpFrom: "",
  });
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [testePara, setTestePara] = useState("");

  useEffect(() => {
    fetchApi("/api/email-config").then(async (r) => {
      if (r.status === 401) return void (window.location.href = comBase("/login"));
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível carregar."); return; }
      setCfg(j);
      setF({
        smtpHost: j.smtpHost ?? "", smtpPort: String(j.smtpPort ?? 587), smtpSecure: !!j.smtpSecure,
        smtpUser: j.smtpUser ?? "", smtpPass: "", smtpFrom: j.smtpFrom ?? "",
      });
    });
  }, []);

  function aplicarProvedor(p: Provedor) {
    setProvedor(p);
    const preset = PROVEDORES[p];
    if (preset) setF((ant) => ({ ...ant, smtpHost: preset.host, smtpPort: preset.porta, smtpSecure: preset.secure }));
  }

  async function salvar() {
    const r = await fetchApi("/api/email-config", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        smtpHost: f.smtpHost.trim() || null, smtpPort: Number(f.smtpPort) || 587, smtpSecure: f.smtpSecure,
        smtpUser: f.smtpUser.trim() || null,
        smtpPass: f.smtpPass.trim() ? f.smtpPass : undefined,
        smtpFrom: f.smtpFrom.trim() || null,
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar."); return; }
    setCfg(j);
    setF((ant) => ({ ...ant, smtpPass: "" }));
    setOk(true); setMsg("Configuração de e-mail salva.");
  }

  async function enviarTeste() {
    const r = await fetchApi("/api/email-config", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ para: testePara.trim() }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro || "Não foi possível enviar o teste."); return; }
    setOk(true); setMsg(`E-mail de teste enviado para ${j.para}. Confira a caixa de entrada (e a pasta de spam).`);
  }

  const texto = (chave: keyof typeof f, rotuloCampo: string, placeholder: string) => (
    <div>
      <label className={rotulo} htmlFor={`em-${chave}`}>{rotuloCampo}</label>
      <input id={`em-${chave}`} className={campo} placeholder={placeholder} value={f[chave] as string}
        onChange={(e) => setF({ ...f, [chave]: e.target.value })} />
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-[#1e3a8a]">E-mail da conta (recuperação de senha)</h1>
      <p className="text-gray-600">
        Conta usada para <strong>enviar</strong> os e-mails de recuperação de senha e convites — somente envio
        (SMTP). Recebimento (IMAP/POP) não é usado pelo aplicativo. As senhas ficam criptografadas e nunca são exibidas de volta.
      </p>
      {cfg?.configurado
        ? <p className={avisoOk}>SMTP configurado ({cfg.smtpHost}:{cfg.smtpPort}).</p>
        : <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800">
            SMTP ainda não configurado — os e-mails de recuperação ficam apenas no log do servidor.
          </p>}
      {msg && <p role={ok ? "status" : "alert"} className={ok ? avisoOk : avisoErro}>{msg}</p>}

      <section className={`${cartao} space-y-3`}>
        <h2 className={tituloSecao}>Envio (SMTP)</h2>
        <div>
          <span className={rotulo} id="em-provedor-label">Provedor da conta</span>
          <div className="mt-1 flex flex-wrap gap-1.5" role="radiogroup" aria-labelledby="em-provedor-label">
            {([
              ["gmail", "Gmail"],
              ["outlook", "Outlook / Hotmail"],
              ["personalizado", "Personalizado"],
            ] as [Provedor, string][]).map(([valor, rotuloBtn]) => (
              <button key={valor} type="button" role="radio" aria-checked={provedor === valor}
                onClick={() => aplicarProvedor(valor)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                  provedor === valor ? "bg-indigo-700 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}>
                {rotuloBtn}
              </button>
            ))}
          </div>
          {provedor === "gmail" && (
            <p className="mt-2 text-sm text-gray-600">
              Gmail exige <strong>senha de app</strong> (Conta Google → Segurança → Senhas de app, com a verificação em duas etapas ativada);
              a senha normal da conta é recusada pelo Gmail para envio SMTP.
            </p>
          )}
          {provedor === "outlook" && (
            <p className="mt-2 text-sm text-gray-600">
              Outlook/Hotmail: usuário é o e-mail completo. Contas Microsoft podem exigir senha de aplicativo
              (ou desativaram o acesso SMTP básico) — se o teste falhar, verifique esse acesso na conta Microsoft.
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          {texto("smtpHost", "Servidor SMTP", "smtp.gmail.com")}
          <div>
            <label className={rotulo} htmlFor="em-smtpPort">Porta</label>
            <input id="em-smtpPort" className={campo} type="number" min={1} max={65535} placeholder="587"
              value={f.smtpPort} onChange={(e) => setF({ ...f, smtpPort: e.target.value })} />
          </div>
        </div>
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" className="h-5 w-5" checked={f.smtpSecure}
            onChange={(e) => setF({ ...f, smtpSecure: e.target.checked })} />
          Conexão segura direta (SSL) — porta 465 (em 587, o STARTTLS é usado automaticamente)
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {texto("smtpUser", "Usuário da conta", "contato@amaodedeus.com.br")}
          <div>
            <label className={rotulo} htmlFor="em-smtpPass">
              Senha {cfg?.temSmtpPass && <span className={`${selo} bg-emerald-100 text-emerald-800`}>senha salva</span>}
            </label>
            <SenhaInput id="em-smtpPass" autoComplete="off"
              placeholder={cfg?.temSmtpPass ? "Deixe vazio para manter a atual" : "Senha da conta (ou senha de app)"}
              value={f.smtpPass} onChange={(e) => setF({ ...f, smtpPass: e.target.value })} />
          </div>
        </div>
        {texto("smtpFrom", "E-mail remetente (De)", "contato@amaodedeus.com.br — vazio usa o usuário acima")}
      </section>

      <button className={botao} onClick={() => void salvar()}>Salvar configuração de e-mail</button>

      <section className={`${cartao} space-y-3`}>
        <h2 className={tituloSecao}>Testar envio</h2>
        <p className="text-sm text-gray-600">Salve a configuração acima e envie um e-mail de teste para conferir.</p>
        <div className="flex flex-wrap gap-2">
          <input className={`${campo} max-w-sm flex-1`} type="email" placeholder="seu@email.com" value={testePara}
            onChange={(e) => setTestePara(e.target.value)} aria-label="E-mail para o teste" />
          <button className={botaoSecundario} onClick={() => void enviarTeste()}>Enviar e-mail de teste</button>
        </div>
      </section>
    </main>
  );
}
