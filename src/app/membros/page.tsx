"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import SenhaInput from "@/lib/SenhaInput";
import { emailDeTeste, MENSAGEM_EMAIL_REAL } from "@/lib/email";
import { campo, rotulo, botao, botaoSecundario, botaoPerigo, cartao, tituloSecao, selo, iconeBtn, rotuloPapel, ehGestorPapel, comBase } from "@/lib/ui";
import { IconeLapiz, IconeX } from "@/lib/icones";

type Usuario = {
  id: string; nome: string; email: string; apelido?: string | null; telefone: string | null;
  papelGlobal: string; ativo: boolean; deveTrocarSenha: boolean; ultimoLogin: string | null;
  emailVerificado?: boolean; preCadastro?: boolean;
  funcoes?: { funcaoId: string }[];
  gruposMembro?: { grupoId: string; papel: string }[];
};
type FuncaoCatalogo = { id: string; nome: string; areaId: string; area: { nome: string } };
type GrupoCatalogo = { id: string; nome: string };
type ConviteAberto = { id: string; criadoEm: string; expiraEm: string; usos: number };
type FormNovo = { nome: string; email: string; apelido: string; telefone: string; senha: string; senha2: string; papelGlobal: string };
type FormEdicao = {
  id: string; nome: string; email: string; apelido: string; telefone: string; papelGlobal: string; ativo: boolean;
  funcaoIds: string[]; grupoIds: string[];
};

const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const fmtData = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso)) : "nunca entrou";
const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
};


export default function Membros() {
  const [usuarios, setUsuarios] = useState<Usuario[]>();
  const [catalogoFuncoes, setCatalogoFuncoes] = useState<FuncaoCatalogo[]>([]);
  const [catalogoGrupos, setCatalogoGrupos] = useState<GrupoCatalogo[]>([]);
  const [euId, setEuId] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [erroPagina, setErroPagina] = useState("");
  const [modo, setModo] = useState<"direto" | "convite" | "grupo" | "pre">("direto");
  const [preForm, setPreForm] = useState({ nome: "", papelGlobal: "MEMBRO", funcaoIds: [] as string[], grupoIds: [] as string[] });
  const [novo, setNovo] = useState<FormNovo>({ nome: "", email: "", apelido: "", telefone: "", senha: "", senha2: "", papelGlobal: "MEMBRO" });
  const [conviteEmail, setConviteEmail] = useState("");
  const [linkConvite, setLinkConvite] = useState("");
  const [diasGrupo, setDiasGrupo] = useState(15);
  const [linkGrupo, setLinkGrupo] = useState("");
  const [convitesAbertos, setConvitesAbertos] = useState<ConviteAberto[]>([]);
  const [editando, setEditando] = useState<FormEdicao>();
  const [tempGerada, setTempGerada] = useState<{ id: string; nome: string; senha: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function carregar() {
    const r = await fetchApi("/api/usuarios");
    if (r.status === 401) return void (window.location.href = comBase("/login"));
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setUsuarios(j.usuarios);
      setEuId(j.euId);
      setCatalogoFuncoes(j.funcoes ?? []);
      setCatalogoGrupos(j.grupos ?? []);
    } else setErroPagina(j.erro ?? "Não foi possível carregar os membros.");
  }
  async function carregarConvitesAbertos() {
    const r = await fetchApi("/api/convites/aberto");
    if (!r.ok) return;
    const j = await r.json().catch(() => ({}));
    setConvitesAbertos(j.convites ?? []);
  }
  useEffect(() => { carregar(); void carregarConvitesAbertos(); }, []);

  function falhar(texto: string) { setOk(false); setMsg(texto); }
  function salvarMsg(texto: string) { setOk(true); setMsg(texto); }

  async function cadastrarDireto() {
    if (novo.nome.trim().length < 2) return falhar("Informe o nome do membro.");
    if (!novo.email.includes("@")) return falhar("Informe um e-mail válido.");
    if (emailDeTeste(novo.email)) return falhar(MENSAGEM_EMAIL_REAL);
    if (novo.senha !== novo.senha2) return falhar("As senhas não conferem.");
    setEnviando(true);
    try {
      const r = await postJson("/api/usuarios", {
        nome: novo.nome.trim(), email: novo.email.trim(), apelido: novo.apelido.trim() || undefined, telefone: novo.telefone.trim() || undefined,
        senha: novo.senha, papelGlobal: novo.papelGlobal,
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível cadastrar.");
      salvarMsg(
        `Membro "${j.nome}" cadastrado. ` +
        (j.confirmacaoEnviada === false
          ? "Não foi possível enviar o e-mail de confirmação agora — use “Reenviar confirmação” na lista. "
          : "Enviamos um link para ele(a) confirmar o e-mail. ") +
        "Entregue a senha a ele(a) (pode trocá-la depois em “Esqueci minha senha”).",
      );
      setNovo({ nome: "", email: "", apelido: "", telefone: "", senha: "", senha2: "", papelGlobal: "MEMBRO" });
      await carregar();
    } finally { setEnviando(false); }
  }

  async function cadastrarPre() {
    if (preForm.nome.trim().length < 2) return falhar("Informe o nome do membro.");
    setEnviando(true);
    try {
      const r = await postJson("/api/usuarios/pre-cadastro", {
        nome: preForm.nome.trim(), papelGlobal: preForm.papelGlobal,
        funcaoIds: preForm.funcaoIds, grupoIds: preForm.grupoIds,
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível fazer o pré-cadastro.");
      salvarMsg(`Pré-cadastro de "${j.nome}" criado. Ele(a) já pode entrar nas escalas; quando se cadastrar pelo convite/link com o mesmo nome, assume este cadastro sem duplicar.`);
      setPreForm({ nome: "", papelGlobal: "MEMBRO", funcaoIds: [], grupoIds: [] });
      await carregar();
    } finally { setEnviando(false); }
  }

  async function enviarConvite() {
    if (!conviteEmail.includes("@")) return falhar("Informe o e-mail da pessoa.");
    if (emailDeTeste(conviteEmail)) return falhar(MENSAGEM_EMAIL_REAL);
    setEnviando(true);
    setLinkConvite("");
    try {
      const r = await postJson("/api/convites", { email: conviteEmail.trim() });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível enviar o convite.");
      salvarMsg("Convite criado como MEMBRO. Envie pelo WhatsApp com o botão abaixo — a pessoa cria a conta e você ajusta as funções depois.");
      setLinkConvite(j.link ?? "");
      await carregar();
    } finally { setEnviando(false); }
  }

  async function gerarLinkGrupo() {
    setEnviando(true);
    setLinkGrupo("");
    try {
      const r = await postJson("/api/convites/aberto", { dias: diasGrupo });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível gerar o link.");
      salvarMsg("Link para o grupo criado (compartilhável, não individual). Pode enviar no WhatsApp — cada pessoa cria a própria conta enquanto ele valer (sempre entra como membro).");
      setLinkGrupo(j.link ?? "");
      await carregarConvitesAbertos();
    } finally { setEnviando(false); }
  }

  async function revogarLinkGrupo(id: string) {
    if (!window.confirm("Encerrar este link? Quem ainda não se cadastrou não conseguirá mais usar.")) return;
    const r = await postJson(`/api/convites/aberto/${id}/revogar`, {});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível encerrar o link.");
    salvarMsg("Link encerrado.");
    await carregarConvitesAbertos();
  }

  async function salvarEdicao() {
    if (!editando) return;
    const r = await fetchApi(`/api/usuarios/${editando.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: editando.nome.trim(), email: editando.email.trim(), apelido: editando.apelido.trim() || null, telefone: editando.telefone.trim() || null,
        papelGlobal: editando.papelGlobal, ativo: editando.ativo,
        funcaoIds: editando.funcaoIds, grupoIds: editando.grupoIds,
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar.");
    salvarMsg(j.emailVerificado === false
      ? (j.confirmacaoEnviada === false
        ? "Membro atualizado, mas o e-mail de confirmação não saiu agora. Use “Reenviar confirmação” na lista."
        : "Membro atualizado. Enviamos a confirmação para o novo e-mail.")
      : "Membro atualizado.");
    setEditando(undefined);
    await carregar();
  }

  async function excluirConta(u: Usuario) {
    if (!window.confirm(`Excluir permanentemente a conta de ${u.nome} (${u.email})?\n\nO acesso, as funções e os grupos serão removidos. Se houver escalas/regras vinculadas, o sistema bloqueia a exclusão.`)) return;
    const r = await fetchApi(`/api/usuarios/${u.id}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível excluir a conta.");
    salvarMsg(`Conta de ${u.nome} excluída.`);
    await carregar();
  }

  async function gerarSenhaTemporaria(u: Usuario) {
    if (!window.confirm(`Gerar uma senha temporária para ${u.nome}? A senha atual dele deixa de valer e ele terá de trocá-la no primeiro login.`)) return;
    const r = await fetchApi(`/api/usuarios/${u.id}/senha-temporaria`, { method: "POST" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível gerar a senha temporária.");
    setTempGerada({ id: u.id, nome: u.nome, senha: j.senhaTemporaria });
    salvarMsg("Senha temporária gerada abaixo — copie e entregue à pessoa.");
    await carregar();
  }

  async function reenviarConfirmacao(u: Usuario) {
    const r = await postJson(`/api/usuarios/${u.id}/reenviar-confirmacao`, {});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível reenviar.");
    salvarMsg(j.enviado === false
      ? `Não foi possível enviar para ${u.email} agora. Confira o SMTP ou confirme manualmente.`
      : `Confirmação reenviada para ${u.email}.`);
  }

  async function confirmarEmailManual(u: Usuario) {
    if (!window.confirm(`Confirmar manualmente o e-mail de ${u.nome} (${u.email})?\n\nSó faça isso se tiver certeza de que o endereço é real e pertence à pessoa.`)) return;
    const r = await postJson(`/api/usuarios/${u.id}/confirmar-email`, {});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return falhar(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível confirmar.");
    salvarMsg(`E-mail de ${u.nome} confirmado manualmente.`);
    await carregar();
  }

  const mensagemConvite = linkConvite ? `Olá! Você foi convidado(a) para o aplicativo Escala Igreja da nossa igreja.

Nele você poderá ver suas escalas nos cultos, confirmar presença e ensaiar os louvores de cada culto pelo celular.

Para criar sua conta (leva 1 minutinho), abra este link individual (só para você) — ele vale por 7 dias:
${linkConvite}

Informe nome, apelido (opcional), telefone e crie uma senha. Depois disso, a administração ajusta suas funções e grupos. Deus abençoe!` : "";

  const mensagemGrupo = linkGrupo ? `Olá! Este é o link do aplicativo Escala Igreja da nossa igreja.

Nele você vê suas escalas nos cultos, confirma presença e ensaia os louvores de cada culto pelo celular.

O link é para o grupo (pode compartilhar com todos): cada pessoa cria a própria conta por ele. Para entrar, abra:
${linkGrupo}

Preencha nome, e-mail, telefone e crie uma senha. Depois a administração ajusta as funções e grupos. Deus abençoe!` : "";

  const botaoModo = (valor: "direto" | "convite" | "grupo" | "pre", texto: string) => (
    <button className={`rounded-md px-4 py-1.5 font-semibold ${modo === valor ? "bg-indigo-700 text-white" : "text-gray-700"}`}
      onClick={() => setModo(valor)} aria-pressed={modo === valor}>{texto}</button>
  );
  const alternar = (ids: string[], id: string, marcado: boolean) =>
    marcado ? [...ids, id] : ids.filter((x) => x !== id);
  const areasDoCatalogo = [...new Map(catalogoFuncoes.map((f) => [f.area.nome, f])).keys()];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-indigo-900">Membros (contas de acesso)</h1>
      <p className="text-gray-600">
        Cadastre aqui as <strong>pessoas que entram no aplicativo</strong> (login). As funções e os grupos
        de cada pessoa são marcados ao <strong>editar</strong> o membro (lápis) — pode marcar várias funções
        (ex.: cantar no louvor e servir na Santa Ceia em dias diferentes).
      </p>
      {erroPagina && !usuarios && <p role="alert" className={avisoErro}>{erroPagina}</p>}
      {msg && <p role={ok ? "status" : "alert"} className={ok ? avisoOk : avisoErro}>{msg}</p>}

      {usuarios && (
        <>
          <section className={`${cartao} space-y-4`}>
            <h2 className={tituloSecao}>Cadastrar membro</h2>
            <div className="inline-flex rounded-lg border border-gray-300 bg-gray-50 p-1" role="tablist" aria-label="Forma de cadastro">
              {botaoModo("direto", "Criar com senha")}
              {botaoModo("convite", "Convidar por e-mail")}
              {botaoModo("grupo", "Link para grupo")}
              {botaoModo("pre", "Pré-cadastro")}
            </div>

            {modo === "direto" ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={rotulo} htmlFor="m-nome">Nome completo</label>
                    <input id="m-nome" className={campo} autoComplete="off" placeholder="Ex.: Maria Silva"
                      value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="m-email">E-mail (obrigatório, será o login)</label>
                    <input id="m-email" className={campo} type="email" autoComplete="off" required
                      placeholder="maria@igreja.com.br"
                      value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} />
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="m-tel">Telefone (opcional)</label>
                    <input id="m-tel" className={campo} type="tel" placeholder="(00) 00000-0000"
                      value={novo.telefone} onChange={(e) => setNovo({ ...novo, telefone: e.target.value })} />
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="m-apelido">Apelido p/ login (opcional)</label>
                    <input id="m-apelido" className={campo} placeholder="@apelido"
                      value={novo.apelido} onChange={(e) => setNovo({ ...novo, apelido: e.target.value })} />
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="m-papel">Tipo de acesso</label>
                    <select id="m-papel" className={campo} value={novo.papelGlobal}
                      onChange={(e) => setNovo({ ...novo, papelGlobal: e.target.value })}>
                      <option value="MEMBRO">Membro (usa escalas e confirma presença)</option>
                      <option value="ADMIN">Administrador (configurações, membros e escalas)</option>
                      <option value="PASTOR">Pastor (todos os acessos, como administrador)</option>
                      <option value="LIDER_LOUVOR">Líder de louvor (louvores e escalas de louvor)</option>
                    </select>
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="m-senha">Senha inicial</label>
                    <SenhaInput id="m-senha" autoComplete="new-password" placeholder="Mínimo 12 caracteres"
                      value={novo.senha} onChange={(e) => setNovo({ ...novo, senha: e.target.value })} />
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="m-senha2">Repita a senha</label>
                    <SenhaInput id="m-senha2" autoComplete="new-password" placeholder="Repita a senha"
                      value={novo.senha2} onChange={(e) => setNovo({ ...novo, senha2: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && void cadastrarDireto()} />
                  </div>
                </div>
                <button className={botao} disabled={enviando} onClick={() => void cadastrarDireto()}>
                  {enviando ? "Cadastrando…" : "Cadastrar membro"}
                </button>
              </div>
            ) : modo === "convite" ? (
              <div className="space-y-3">
                <div>
                  <label className={rotulo} htmlFor="c-email">E-mail da pessoa (obrigatório)</label>
                  <input id="c-email" className={campo} type="email" required placeholder="pessoa@igreja.com.br"
                    value={conviteEmail} onChange={(e) => setConviteEmail(e.target.value)} />
                  <p className="mt-1 text-sm text-gray-500">
                    A pessoa se cadastra pelo link e entra como <strong>membro</strong>; depois você ajusta
                    funções, grupos e tipo de acesso dela aqui na lista abaixo.
                  </p>
                </div>
                <button className={botao} disabled={enviando} onClick={() => void enviarConvite()}>
                  {enviando ? "Gerando convite…" : "Gerar convite"}
                </button>
                {linkConvite && (
                  <div className="space-y-2">
                    <label className={rotulo} htmlFor="c-link">Link individual do convite (só para a pessoa convidada; válido por 7 dias) — copie e envie:</label>
                    <div className="flex gap-2">
                      <input id="c-link" className={campo} readOnly value={linkConvite} onFocus={(e) => e.target.select()} />
                      <button className={botaoSecundario} onClick={() => { void navigator.clipboard?.writeText(linkConvite); salvarMsg("Link individual copiado."); }}>
                        Copiar link individual
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a className="inline-block rounded-lg bg-[#25D366] px-4 py-2.5 font-semibold text-white shadow-sm transition hover:brightness-95"
                        href={`https://wa.me/?text=${encodeURIComponent(mensagemConvite)}`}
                        target="_blank" rel="noreferrer">
                        Enviar convite individual no WhatsApp
                      </a>
                      <button className={botaoSecundario} onClick={() => { void navigator.clipboard?.writeText(mensagemConvite); salvarMsg("Mensagem individual copiada — cole no WhatsApp."); }}>
                        Copiar mensagem individual
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : modo === "pre" ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">
                  Para quem **ainda não tem conta**: cadastre só nome, papel, funções e grupos.
                  A pessoa já aparece para escalar; quando se cadastrar pelo convite/link com o
                  mesmo nome, assume este cadastro (sem duplicar e sem perder escalas).
                  Se preferir, depois você troca o e-mail placeholder pelo e-mail real dela no lápis Editar.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={rotulo} htmlFor="pre-nome">Nome completo</label>
                    <input id="pre-nome" className={campo} autoComplete="off" placeholder="Ex.: Felipe"
                      value={preForm.nome} onChange={(e) => setPreForm({ ...preForm, nome: e.target.value })} />
                  </div>
                  <div>
                    <label className={rotulo} htmlFor="pre-papel">Tipo de acesso</label>
                    <select id="pre-papel" className={campo} value={preForm.papelGlobal}
                      onChange={(e) => setPreForm({ ...preForm, papelGlobal: e.target.value })}>
                      <option value="MEMBRO">Membro</option>
                      <option value="PASTOR">Pastor</option>
                      <option value="LIDER_LOUVOR">Líder de louvor</option>
                      <option value="ADMIN">Administrador</option>
                    </select>
                  </div>
                </div>
                <fieldset>
                  <legend className="font-semibold">Funções</legend>
                  {areasDoCatalogo.map((areaNome) => (
                    <div key={areaNome} className="mt-2">
                      <h4 className="text-sm font-semibold text-gray-700">{areaNome}</h4>
                      <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5">
                        {catalogoFuncoes.filter((f) => f.area.nome === areaNome).map((f) => (
                          <label key={f.id} className="flex items-center gap-2">
                            <input type="checkbox" className="h-4 w-4" checked={preForm.funcaoIds.includes(f.id)}
                              onChange={(e) => setPreForm({ ...preForm, funcaoIds: alternar(preForm.funcaoIds, f.id, e.target.checked) })} />
                            {f.nome}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  {catalogoFuncoes.length === 0 && <p className="text-sm text-gray-500">Nenhuma função cadastrada ainda.</p>}
                </fieldset>
                {catalogoGrupos.length > 0 && (
                  <fieldset>
                    <legend className="font-semibold">Grupos de louvor</legend>
                    <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5">
                      {catalogoGrupos.map((g) => (
                        <label key={g.id} className="flex items-center gap-2">
                          <input type="checkbox" className="h-4 w-4" checked={preForm.grupoIds.includes(g.id)}
                            onChange={(e) => setPreForm({ ...preForm, grupoIds: alternar(preForm.grupoIds, g.id, e.target.checked) })} />
                          {g.nome}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <button className={botao} disabled={enviando} onClick={() => void cadastrarPre()}>
                  {enviando ? "Cadastrando…" : "Fazer pré-cadastro"}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">
                  Um único link para mandar no grupo de WhatsApp. <strong>Cada pessoa cria a própria conta</strong>
                  {" "}(sempre como membro) enquanto o link estiver válido; depois você ajusta funções, grupos e
                  tipo de acesso aqui na lista.
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label className={rotulo} htmlFor="g-dias">Validade do link</label>
                    <select id="g-dias" className={campo} value={diasGrupo}
                      onChange={(e) => setDiasGrupo(Number(e.target.value))}>
                      <option value={7}>7 dias</option>
                      <option value={15}>15 dias</option>
                      <option value={30}>30 dias</option>
                    </select>
                  </div>
                  <button className={botao} disabled={enviando} onClick={() => void gerarLinkGrupo()}>
                    {enviando ? "Gerando link…" : "Gerar link para o grupo"}
                  </button>
                </div>
                {linkGrupo && (
                  <div className="space-y-2">
                    <label className={rotulo} htmlFor="g-link">Link compartilhável para o grupo — copie e envie:</label>
                    <p className="text-sm font-semibold text-gray-700">
                      Este <strong>não</strong> é um link individual: pode compartilhar com todo o grupo. Cada pessoa cria a própria conta por ele.
                    </p>
                    <div className="flex gap-2">
                      <input id="g-link" className={campo} readOnly value={linkGrupo} onFocus={(e) => e.target.select()} />
                      <button className={botaoSecundario} onClick={() => { void navigator.clipboard?.writeText(linkGrupo); salvarMsg("Link do grupo copiado."); }}>
                        Copiar link do grupo
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a className="inline-block rounded-lg bg-[#25D366] px-4 py-2.5 font-semibold text-white shadow-sm transition hover:brightness-95"
                        href={`https://wa.me/?text=${encodeURIComponent(mensagemGrupo)}`}
                        target="_blank" rel="noreferrer">
                        Enviar mensagem do grupo no WhatsApp
                      </a>
                      <button className={botaoSecundario} onClick={() => { void navigator.clipboard?.writeText(mensagemGrupo); salvarMsg("Mensagem do grupo copiada — cole no WhatsApp."); }}>
                        Copiar mensagem do grupo
                      </button>
                    </div>
                    <p className="text-sm text-gray-500">
                      O link aparece aqui só ao gerar. Se perder, gere outro — o anterior deixa de funcionar.
                    </p>
                  </div>
                )}
                {convitesAbertos.length > 0 && (
                  <div className="space-y-1 border-t border-gray-100 pt-3">
                    <p className="text-sm font-semibold">Links ativos</p>
                    <ul className="space-y-1.5">
                      {convitesAbertos.map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="text-gray-600">
                            criado em {fmtData(c.criadoEm)} · expira em {fmtData(c.expiraEm)} · {c.usos} cadastro(s)
                          </span>
                          <button className={botaoPerigo} onClick={() => void revogarLinkGrupo(c.id)}>Encerrar link</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className={tituloSecao}>Membros cadastrados ({usuarios.length})</h2>
            <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white px-3 shadow-sm">
              {usuarios.map((u) => {
                const meta = [
                  u.email,
                  ...(u.apelido ? [`@${u.apelido}`] : []),
                  `último acesso ${fmtData(u.ultimoLogin)}`,
                  ...(u.funcoes?.length ? [`${u.funcoes.length} função(ões)`] : []),
                  ...(u.gruposMembro?.length ? [`${u.gruposMembro.length} grupo(s)`] : []),
                ].join(" · ");
                return (
                  <li key={u.id} className="py-2">
                    {editando?.id === u.id ? (
                      <div className="space-y-3 pt-1 pb-2">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className={rotulo} htmlFor={`e-nome-${u.id}`}>Nome</label>
                            <input id={`e-nome-${u.id}`} className={campo} value={editando.nome}
                              onChange={(e) => setEditando({ ...editando, nome: e.target.value })} />
                          </div>
                          <div>
                            <label className={rotulo} htmlFor={`e-tel-${u.id}`}>Telefone</label>
                            <input id={`e-tel-${u.id}`} className={campo} type="tel" value={editando.telefone}
                              onChange={(e) => setEditando({ ...editando, telefone: e.target.value })} />
                          </div>
                          <div>
                            <label className={rotulo} htmlFor={`e-papel-${u.id}`}>Tipo de acesso</label>
                            <select id={`e-papel-${u.id}`} className={campo} value={editando.papelGlobal}
                              onChange={(e) => setEditando({ ...editando, papelGlobal: e.target.value })}>
                              <option value="MEMBRO">Membro</option>
                              <option value="ADMIN">Administrador</option>
                              <option value="PASTOR">Pastor</option>
                              <option value="LIDER_LOUVOR">Líder de louvor</option>
                            </select>
                          </div>
                          <p className="flex items-end pb-2 text-sm text-gray-500">
                            Para remover o acesso, exclua a conta (botão X na lista).
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className={rotulo} htmlFor={`e-email-${u.id}`}>E-mail (login)</label>
                            <input id={`e-email-${u.id}`} className={campo} type="email" value={editando.email}
                              onChange={(e) => setEditando({ ...editando, email: e.target.value })} />
                          </div>
                          <div>
                            <label className={rotulo} htmlFor={`e-apelido-${u.id}`}>Apelido (login)</label>
                            <input id={`e-apelido-${u.id}`} className={campo} placeholder="@apelido" value={editando.apelido}
                              onChange={(e) => setEditando({ ...editando, apelido: e.target.value })} />
                          </div>
                        </div>

                        <fieldset>
                          <legend className="font-semibold">Funções (pode marcar várias)</legend>
                          <p className="text-sm text-gray-600">Ex.: cantar no louvor num dia e servir na Santa Ceia no outro.</p>
                          {areasDoCatalogo.map((areaNome) => (
                            <div key={areaNome} className="mt-2">
                              <h4 className="text-sm font-semibold text-gray-700">{areaNome}</h4>
                              <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                                {catalogoFuncoes.filter((f) => f.area.nome === areaNome).map((f) => (
                                  <label key={f.id} className="flex items-center gap-2">
                                    <input type="checkbox" className="h-4 w-4" checked={editando.funcaoIds.includes(f.id)}
                                      onChange={(e) => setEditando({ ...editando, funcaoIds: alternar(editando.funcaoIds, f.id, e.target.checked) })} />
                                    {f.nome}
                                  </label>
                                ))}
                              </div>
                            </div>
                          ))}
                          {catalogoFuncoes.length === 0 && <p className="text-sm text-gray-500">Nenhuma função cadastrada ainda.</p>}
                        </fieldset>

                        <fieldset>
                          <legend className="font-semibold">Grupos (pode marcar vários)</legend>
                          <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                            {catalogoGrupos.map((g) => (
                              <label key={g.id} className="flex items-center gap-2">
                                <input type="checkbox" className="h-4 w-4" checked={editando.grupoIds.includes(g.id)}
                                  onChange={(e) => setEditando({ ...editando, grupoIds: alternar(editando.grupoIds, g.id, e.target.checked) })} />
                                {g.nome}
                              </label>
                            ))}
                            {catalogoGrupos.length === 0 && <span className="text-sm text-gray-500">Nenhum grupo cadastrado.</span>}
                          </div>
                        </fieldset>

                        <div className="space-y-2 border-t border-gray-100 pt-3">
                          <p className="font-semibold">Senha temporária (primeiro acesso)</p>
                          <p className="text-sm text-gray-600">
                            Gera uma senha nova para esta pessoa. Ela terá de trocá-la obrigatoriamente
                            no primeiro login. Use para membros antigos ou de teste que nunca entraram.
                          </p>
                          <button className={botaoSecundario} onClick={() => void gerarSenhaTemporaria(u)}>
                            Gerar senha temporária
                          </button>
                          {tempGerada?.id === u.id && (
                            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                              <span className="font-mono font-bold">{tempGerada.senha}</span>
                              <button className={botaoSecundario}
                                onClick={() => { void navigator.clipboard?.writeText(tempGerada.senha); salvarMsg("Senha temporária copiada."); }}>
                                Copiar
                              </button>
                              <span className="text-sm text-amber-800">Entregue à pessoa e apague esta tela.</span>
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <button className={botao} onClick={() => void salvarEdicao()}>Salvar</button>
                          <button className={botaoSecundario} onClick={() => { setEditando(undefined); setTempGerada(null); }}>Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-800" aria-hidden>
                          {iniciais(u.nome)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">
                            {u.nome}
                            {u.id === euId && <span className={`${selo} ml-2 bg-sky-100 text-sky-800`}>você</span>}
                            <span className={`${selo} ml-2 ${u.papelGlobal === "PASTOR" ? "bg-violet-100 text-violet-800" : u.papelGlobal === "LIDER_LOUVOR" ? "bg-cyan-100 text-cyan-800" : ehGestorPapel(u.papelGlobal) ? "bg-indigo-100 text-indigo-800" : "bg-gray-200 text-gray-700"}`}>
                              {rotuloPapel(u.papelGlobal)}
                            </span>
                            {u.deveTrocarSenha && <span className={`${selo} ml-1 bg-amber-100 text-amber-800`}>senha temporária</span>}
                            {u.preCadastro && <span className={`${selo} ml-1 bg-amber-100 text-amber-800`}>pré-cadastro</span>}
                            {!u.ativo && <span className={`${selo} ml-1 bg-red-100 text-red-800`}>inativo</span>}
                          </p>
                          <p className="truncate text-sm text-gray-500">{meta}</p>
                          {!u.emailVerificado && (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-amber-700">e-mail não confirmado</span>
                              <button className="font-semibold text-indigo-700 underline" onClick={() => void reenviarConfirmacao(u)}>
                                Reenviar confirmação
                              </button>
                              <button className="font-semibold text-gray-600 underline" onClick={() => void confirmarEmailManual(u)}>
                                Confirmar manualmente
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <button className={iconeBtn} title="Editar" aria-label={`Editar ${u.nome}`}
                            onClick={() => { setTempGerada(null); setEditando({ id: u.id, nome: u.nome, email: u.email, apelido: u.apelido ?? "", telefone: u.telefone ?? "", papelGlobal: u.papelGlobal, ativo: u.ativo, funcaoIds: (u.funcoes ?? []).map((f) => f.funcaoId), grupoIds: (u.gruposMembro ?? []).map((g) => g.grupoId) }); }}>
                            <IconeLapiz />
                          </button>
                          <button
                            className={`${iconeBtn} text-red-600 hover:bg-red-50 disabled:opacity-40`}
                            title={u.id === euId ? "Você não pode excluir a si mesmo" : "Excluir conta"}
                            aria-label={`Excluir conta de ${u.nome}`}
                            disabled={u.id === euId}
                            onClick={() => void excluirConta(u)}>
                            <IconeX />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
