"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchApi, postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { emailDeTeste, MENSAGEM_EMAIL_REAL } from "@/lib/email";
import { campo, rotulo, botao, botaoSecundario, comBase } from "@/lib/ui";

const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";

// Convite aberto: um único link para o grupo. Cada pessoa cria a própria conta.
export default function ConviteAberto() {
  const { token } = useParams<{ token: string }>();
  const [igrejaNome, setIgrejaNome] = useState<string | null>(null);
  const [expiraEm, setExpiraEm] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [apelido, setApelido] = useState("");
  const [telefone, setTelefone] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [criado, setCriado] = useState<{ email: string; enviada: boolean } | null>(null);
  const [msgReenvio, setMsgReenvio] = useState("");

  useEffect(() => {
    fetchApi(`/api/convites/aberto/${token}`).then(async (r) => {
      const j = await r.json();
      if (r.ok) {
        setIgrejaNome(j.igrejaNome);
        setExpiraEm(j.expiraEm);
      } else setErro(j.erro);
    });
  }, [token]);

  async function criar() {
    setErro("");
    if (!email.includes("@")) return setErro("Informe um e-mail válido.");
    if (emailDeTeste(email)) return setErro(MENSAGEM_EMAIL_REAL);
    if (senha !== senha2) return setErro("As senhas não conferem.");
    const r = await postJson(`/api/convites/aberto/${token}/aceitar`, {
      nome: nome.trim(), email: email.trim(), apelido: apelido.trim() || undefined,
      telefone: telefone || undefined, senha,
    });
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      setCriado({ email: j.usuario?.email ?? email, enviada: j.confirmacaoEnviada !== false });
    } else {
      const j = await r.json().catch(() => ({}));
      setErro(j.erro === "Dados inválidos"
        ? (Object.values(j.detalhes ?? {}).flat().join(". ") || "Confira nome, e-mail e senha.")
        : (j.erro ?? "Não foi possível criar a conta."));
    }
  }

  async function reenviar() {
    const alvo = criado?.email ?? email;
    if (!alvo) return;
    setMsgReenvio("");
    const r = await postJson("/api/auth/confirmar-email/reenviar", { email: alvo });
    const j = await r.json().catch(() => ({}));
    setMsgReenvio(r.ok ? j.mensagem : (j.erro ?? "Não foi possível reenviar agora."));
  }

  const validade = expiraEm
    ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(expiraEm))
    : null;

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-xl font-bold">{criado ? "Confirme seu e-mail" : "Criar minha conta"}</h1>

      {criado ? (
        <>
          <p className={avisoOk}>Conta criada! Falta só confirmar seu e-mail para entrar.</p>
          <p>
            {criado.enviada
              ? <>Enviamos um link de confirmação para <strong>{criado.email}</strong>. Abra o e-mail e clique no link.</>
              : <>O envio automático não saiu agora. Peça ao administrador para reenviar ou confirmar seu e-mail manualmente.</>}
          </p>
          <p className="text-sm text-gray-600">
            O link vale por 2 dias. Se não achar a mensagem, confira a caixa de spam ou reenvie abaixo.
            Depois de confirmar, é só entrar com o e-mail e a senha que você acabou de criar.
          </p>
          {msgReenvio && <p className="text-sm font-semibold text-gray-700">{msgReenvio}</p>}
          <div className="flex flex-wrap gap-2">
            <button className={botaoSecundario} onClick={() => void reenviar()}>Reenviar confirmação</button>
            <a className={botao} href={comBase("/login")}>Ir para o login</a>
          </div>
        </>
      ) : (
        <>
      {!igrejaNome && erro && <p role="alert" className={avisoErro}>{erro}</p>}
      {igrejaNome && (
        <>
          <p>
            Você recebeu o link do <strong>Escala Igreja</strong>, aplicativo da igreja <strong>{igrejaNome}</strong>.
            Nele você vê suas escalas nos cultos, confirma presença e acompanha os louvores de cada culto pelo celular.
          </p>
          <p className="text-sm text-gray-600">
            Este link é para o grupo: <strong>cada pessoa cria a sua própria conta</strong> abaixo.
            {validade && <> Ele é válido até <strong>{validade}</strong>.</>} A administração ajusta funções e
            grupos depois do cadastro.
          </p>

          <div>
            <label className={rotulo} htmlFor="ca-nome">Seu nome</label>
            <input id="ca-nome" className={campo} autoComplete="name" placeholder="Nome completo"
              value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="ca-email">Seu e-mail (obrigatório, será o login)</label>
            <input id="ca-email" className={campo} type="email" autoComplete="email" required
              placeholder="voce@igreja.com.br"
              value={email} onChange={(e) => setEmail(e.target.value)} />
            <p className="mt-1 text-sm text-gray-500">
              Use um e-mail real — é por ele que você recupera a senha se esquecer.
            </p>
          </div>
          <div>
            <label className={rotulo} htmlFor="ca-apelido">Apelido para login (opcional)</label>
            <input id="ca-apelido" className={campo} placeholder="@seu.apelido"
              value={apelido} onChange={(e) => setApelido(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="ca-tel">Telefone (opcional)</label>
            <input id="ca-tel" className={campo} type="tel" autoComplete="tel" placeholder="(00) 00000-0000"
              value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="ca-senha">Senha (mín. 12 caracteres)</label>
            <SenhaInput id="ca-senha" autoComplete="new-password" placeholder="Crie sua senha"
              value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          <div>
            <label className={rotulo} htmlFor="ca-senha2">Repita a senha</label>
            <SenhaInput id="ca-senha2" autoComplete="new-password" placeholder="Repita a senha"
              value={senha2} onChange={(e) => setSenha2(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void criar()} />
          </div>
          {erro && <p role="alert" className={avisoErro}>{erro}</p>}
          <button onClick={() => void criar()} className={`${botao} w-full py-3 text-base`}>Criar conta</button>
          <p className="text-sm text-gray-600">
            Depois de criar a conta, você recebe um e-mail para confirmar que ele existe. Só então o acesso é liberado.
          </p>
        </>
      )}
        </>
      )}
    </main>
  );
}
