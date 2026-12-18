"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { campo, rotulo, botao, botaoSecundario, cartao, tituloSecao, selo, iconeBtn, comBase } from "@/lib/ui";
import { IconeLapiz, IconeX } from "@/lib/icones";
import { MODALIDADES_CULTO, rotuloModalidadeCulto, classeModalidadeCulto, type ModalidadeCulto } from "@/lib/modalidade";
import Logo from "./Logo";

type Vaga = { funcaoId: string; quantidade: number; obrigatoria: boolean; ativaPorPadrao: boolean };
type Culto = {
  id?: string; nome: string; diaSemana: number; hora: string; modalidade?: ModalidadeCulto; ativo: boolean; santaCeia?: boolean;
  vagas: Vaga[]; grupoIds?: string[]; grupos?: { grupoId: string }[];
};
type Funcao = { id: string; nome: string; usuarios?: { usuarioId: string }[] };
type Area = { id: string; nome: string; funcoes: Funcao[] };
type Grupo = { id: string; nome: string; areaId: string; area?: { nome: string }; membros?: { usuarioId: string; papel: string }[] };
type Usuario = { id: string; nome: string; email: string; ativo: boolean; funcoes: { funcaoId: string }[] };
type Dados = {
  igreja?: { nome: string; logo: string | null } | null;
  areas: Area[]; cultos: Culto[]; grupos: Grupo[]; usuarios: Usuario[];
  perfil?: { gestor: boolean; liderLouvor?: boolean; liderGrupos: string[]; coordenadorAreas: string[]; euId: string };
};

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const NOVO: Culto = { nome: "", diaSemana: 0, hora: "19:30", modalidade: "PRESENCIAL", ativo: true, santaCeia: false, vagas: [], grupoIds: [] };
const entradaNum = "w-20 rounded-lg border border-gray-300 bg-white px-2 py-2 text-center shadow-sm";
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";

export default function Config() {
  const [dados, setDados] = useState<Dados>();
  const [c, setC] = useState<Culto>();
  const [novo, setNovo] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [editArea, setEditArea] = useState<{ id: string; nome: string }>();
  const [editFuncao, setEditFuncao] = useState<{ id: string; nome: string }>();
  const [editGrupo, setEditGrupo] = useState<{ id: string; nome: string }>();
  const [nomeIgreja, setNomeIgreja] = useState("");
  const [selecaoMembros, setSelecaoMembros] = useState<Record<string, string[]>>({});

  async function carregar() {
    const r = await fetchApi("/api/config");
    if (r.status === 401) return void (window.location.href = comBase("/login"));
    const j = await r.json().catch(() => ({}));
    if (r.ok) setDados(j);
    else { setOk(false); setMsg(j.erro ?? "Não foi possível carregar."); }
  }
  useEffect(() => { carregar(); }, []);
  useEffect(() => {
    if (dados?.igreja?.nome) setNomeIgreja(dados.igreja.nome);
  }, [dados?.igreja?.nome]);

  async function enviar(corpo: object, chave?: string): Promise<boolean> {
    const r = await postJson("/api/config", corpo);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setOk(false);
      setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar.");
      await carregar();
      return false;
    }
    setOk(true); setMsg("Salvo.");
    if (chave) setNovo((p) => ({ ...p, [chave]: "" }));
    await carregar();
    return true;
  }

  async function excluir(corpo: object, rotuloItem: string) {
    if (window.confirm(`Excluir ${rotuloItem}? Esta ação não pode ser desfeita.`)) await enviar(corpo);
  }

  const linhaNovo = (chave: string, placeholder: string, textoBotao: string, onOk: () => void | Promise<void>) => (
    <div className="flex gap-2">
      <input className={campo} placeholder={placeholder} value={novo[chave] ?? ""}
        onChange={(e) => setNovo({ ...novo, [chave]: e.target.value })}
        onKeyDown={(e) => { if (e.key === "Enter") void onOk(); }} />
      <button className={botao} onClick={() => void onOk()}>{textoBotao}</button>
    </div>
  );

  function vagaDe(funcaoId: string): Vaga {
    return c?.vagas.find((v) => v.funcaoId === funcaoId)
      ?? { funcaoId, quantidade: 0, obrigatoria: true, ativaPorPadrao: true };
  }
  function atualizarVaga(funcaoId: string, patch: Partial<Vaga>) {
    if (!c) return;
    const resto = c.vagas.filter((v) => v.funcaoId !== funcaoId);
    const atual = { ...vagaDe(funcaoId), ...patch };
    setC({ ...c, vagas: atual.quantidade > 0 ? [...resto, atual] : resto });
  }
  function alternarGrupo(grupoId: string, marcado: boolean) {
    if (!c) return;
    const ids = new Set(c.grupoIds ?? []);
    if (marcado) ids.add(grupoId); else ids.delete(grupoId);
    setC({ ...c, grupoIds: [...ids] });
  }

  async function salvarCulto() {
    if (!c || c.nome.trim().length < 2) { setOk(false); setMsg("Informe o nome do culto."); return; }
    if (await enviar({
      ...c, tipo: "culto", id: c.id, grupoIds: c.grupoIds ?? [],
      vagas: c.vagas.filter((v) => v.quantidade > 0),
    })) setC(undefined);
  }

  const nomeGrupo = (id: string) => dados?.grupos.find((g) => g.id === id)?.nome ?? "?";

  // Perfil: gestor (ADMIN/PASTOR) faz tudo; líder/coordenador só a sua área/grupos.
  const gestor = dados?.perfil?.gestor ?? false;
  const liderDaArea = (areaId: string) =>
    !!dados?.perfil?.liderGrupos.some((gid) => dados.grupos.some((g) => g.id === gid && g.areaId === areaId));
  const podeFuncao = (areaId: string) =>
    gestor || liderDaArea(areaId) || (dados?.perfil?.coordenadorAreas.includes(areaId) ?? false)
    || !!(dados?.perfil?.liderLouvor && dados?.grupos.some((g) => g.areaId === areaId));
  // Atribuição membro↔grupo: somente administrador/pastor (o servidor também barra o líder aqui).
  const podeMembrosDoGrupo = (_grupoId: string) => gestor;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-indigo-900">Configurações</h1>
      {msg && <p role="status" className={ok ? avisoOk : avisoErro}>{msg}</p>}
      <nav className="flex flex-wrap gap-2" aria-label="Configurações rápidas">
        <a href={comBase("/config/regras")} className={botaoSecundario}>Regras de escala (fixo/rodízio)</a>
        {gestor && <a href={comBase("/config/email")} className={botaoSecundario}>E-mail (recuperação de senha)</a>}
        {gestor && <a href={comBase("/config/spotify")} className={botaoSecundario}>Spotify (busca de links)</a>}
        {gestor && <a href={comBase("/membros")} className={botaoSecundario}>Membros (contas de acesso)</a>}
        <a href={comBase("/indisponibilidades")} className={botaoSecundario}>Indisponibilidades</a>
        <a href={comBase("/escalas")} className={botaoSecundario}>Ver escalas</a>
      </nav>
      {gestor && (
      <section className={`${cartao} space-y-3`}>
        <h2 className={tituloSecao}>Dados da igreja</h2>
        <p className="text-sm text-gray-600">
          Nome e logomarca exibidos no topo do aplicativo. Uma instalação nova cadastra a igreja
          pela tela de primeiro acesso (<a href={comBase("/setup")} className="font-semibold text-indigo-700 underline">/setup</a>).
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <label className={rotulo} htmlFor="igreja-nome">Nome da igreja</label>
            <input id="igreja-nome" className={campo} value={nomeIgreja} placeholder="Nome da igreja"
              onChange={(e) => setNomeIgreja(e.target.value)} />
          </div>
          <button className={botao} onClick={async () => {
            if (nomeIgreja.trim().length < 2) { setOk(false); setMsg("Informe o nome da igreja."); return; }
            if (await enviar({ tipo: "igreja", nome: nomeIgreja.trim() })) window.location.reload();
          }}>Salvar nome</button>
        </div>
        <Logo logo={dados?.igreja?.logo} />
      </section>
      )}

      {/* ---------- Cultos ---------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={tituloSecao}>Cultos e programações semanais</h2>
          {!c && gestor && <button className={botao} onClick={() => setC(NOVO)}>Novo culto</button>}
        </div>
        {!c && dados && dados.cultos.length === 0 && (
          <p className={cartao}>Nenhum culto cadastrado ainda. Cadastre o primeiro com “Novo culto”.</p>
        )}
        {!c && dados?.cultos.map((x) => (
          <article key={x.id} className={`${cartao} flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <p className="font-bold">{x.nome}{" "}
                <span className={`${selo} ${x.ativo ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-600"}`}>{x.ativo ? "Ativo" : "Inativo"}</span>
                {x.modalidade && <span className={`${selo} ml-1 ${classeModalidadeCulto(x.modalidade)}`}>{rotuloModalidadeCulto[x.modalidade]}</span>}
                {x.santaCeia && <span className={`${selo} ml-1 bg-amber-100 text-amber-800`}>Santa Ceia</span>}
              </p>
              <p className="text-sm text-gray-600">
                {DIAS[x.diaSemana]} às {x.hora} · {x.vagas.length} função(ões) com vaga
                {x.grupos?.length ? ` · Grupo(s): ${x.grupos.map((g) => nomeGrupo(g.grupoId)).join(", ")}` : ""}
              </p>
            </div>
            {gestor && (
              <div className="flex gap-1.5">
                <button className={iconeBtn} title="Editar culto" aria-label={`Editar ${x.nome}`} onClick={() => setC({ ...x, grupoIds: x.grupos?.map((g) => g.grupoId) ?? [] })}><IconeLapiz /></button>
                <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Excluir culto" aria-label={`Excluir ${x.nome}`} onClick={() => void excluir({ tipo: "culto_excluir", id: x.id }, `o culto ${x.nome}`)}><IconeX /></button>
              </div>
            )}
          </article>
        ))}
        {c && (
          <section className={`${cartao} space-y-4`}>
            <div>
              <label className={rotulo} htmlFor="culto-nome">Nome do culto</label>
              <input id="culto-nome" className={campo} placeholder="Ex.: Culto de Domingo" value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} />
              <label className="mt-2 flex items-center gap-2 font-medium">
                <input type="checkbox" className="h-5 w-5" checked={!!c.santaCeia}
                  onChange={(e) => setC({ ...c, santaCeia: e.target.checked })} />
                Santa Ceia neste culto-modelo
              </label>
              <p className="mt-1 text-sm text-gray-500">
                Marque aqui só se toda ocorrência deste modelo for Santa Ceia. Para um domingo específico
                (ex.: último domingo do mês), marque “Santa Ceia” ao editar aquele culto em Escalas.
              </p>
              <div className="mt-3 max-w-xs">
                <label className={rotulo} htmlFor="culto-modalidade">Modalidade</label>
                <select id="culto-modalidade" className={campo} value={c.modalidade ?? "PRESENCIAL"}
                  onChange={(e) => setC({ ...c, modalidade: e.target.value as ModalidadeCulto })}>
                  {MODALIDADES_CULTO.map((m) => <option key={m} value={m}>{rotuloModalidadeCulto[m]}</option>)}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={rotulo} htmlFor="culto-dia">Dia da semana</label>
                <select id="culto-dia" className={campo} value={c.diaSemana} onChange={(e) => setC({ ...c, diaSemana: Number(e.target.value) })}>
                  {DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className={rotulo} htmlFor="culto-hora">Horário</label>
                <input id="culto-hora" type="time" className={campo} value={c.hora} onChange={(e) => setC({ ...c, hora: e.target.value })} />
              </div>
            </div>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" className="h-5 w-5" checked={c.ativo} onChange={(e) => setC({ ...c, ativo: e.target.checked })} />
              Ativo (gera escalas)
            </label>

            <fieldset>
              <legend className="font-bold">Grupos que tocam por padrão</legend>
              {dados && dados.grupos.length === 0 && <p className="text-sm text-gray-600">Nenhum grupo cadastrado ainda (cadastre em “Grupos de louvor” abaixo).</p>}
              <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                {dados?.grupos.map((g) => (
                  <label key={g.id} className="flex items-center gap-2">
                    <input type="checkbox" className="h-5 w-5" checked={(c.grupoIds ?? []).includes(g.id)}
                      onChange={(e) => alternarGrupo(g.id, e.target.checked)} />
                    {g.nome}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="font-bold">Vagas por função</legend>
              <p className="text-sm text-gray-600">Quantidade 0 deixa a função fora deste culto. “Obrigatória” aparece em vermelho quando ninguém é escalado; “Ativa ao gerar” desliga vagas opcionais (ex.: projeção) que nascem desativadas. <strong>Vocal é liberado</strong>: na escala dá para adicionar vários vocais (a quantidade abaixo segue valendo para o rodízio automático).</p>
              {dados?.areas.map((a) => (
                <details key={a.id} className="border-t border-gray-100 py-1" open>
                  <summary className="cursor-pointer py-2 font-bold">{a.nome}</summary>
                  {a.funcoes.length === 0 && <p className="pb-2 text-sm text-gray-500">Sem funções — cadastre em “Ministérios e funções”.</p>}
                  {a.funcoes.map((f) => {
                    const v = vagaDe(f.id);
                    return (
                      <div key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
                        <span className="min-w-36 flex-1 font-medium">{f.nome}</span>
                        <label className="flex items-center gap-1 text-sm">Qtd.
                          <input type="number" min={0} max={20} className={entradaNum} value={v.quantidade}
                            onChange={(e) => atualizarVaga(f.id, { quantidade: Math.max(0, Number(e.target.value) || 0) })} />
                        </label>
                        <label className="flex items-center gap-1 text-sm">
                          <input type="checkbox" className="h-4 w-4" disabled={v.quantidade === 0} checked={v.obrigatoria}
                            onChange={(e) => atualizarVaga(f.id, { obrigatoria: e.target.checked })} /> Obrigatória
                        </label>
                        <label className="flex items-center gap-1 text-sm">
                          <input type="checkbox" className="h-4 w-4" disabled={v.quantidade === 0} checked={v.ativaPorPadrao}
                            onChange={(e) => atualizarVaga(f.id, { ativaPorPadrao: e.target.checked })} /> Ativa ao gerar
                        </label>
                      </div>
                    );
                  })}
                </details>
              ))}
            </fieldset>

            <div className="flex gap-2">
              <button className={botao} onClick={() => void salvarCulto()}>Salvar culto</button>
              <button className={botaoSecundario} onClick={() => setC(undefined)}>Cancelar</button>
            </div>
          </section>
        )}
      </section>

      {/* ---------- Ministérios e funções ---------- */}
      <section className="space-y-3">
        <h2 className={tituloSecao}>Ministérios e funções</h2>
        {dados?.areas.map((a) => (
          <article key={a.id} className={cartao}>
            {editArea?.id === a.id ? (
              <div className="flex flex-wrap items-center gap-2">
                <input className={campo} aria-label="Nome do ministério" value={editArea.nome}
                  onChange={(e) => setEditArea({ ...editArea, nome: e.target.value })} />
                <button className={botao} onClick={async () => { if (await enviar({ tipo: "area", id: a.id, nome: editArea.nome })) setEditArea(undefined); }}>Salvar</button>
                <button className={botaoSecundario} onClick={() => setEditArea(undefined)}>Cancelar</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold">{a.nome}</h3>
                {gestor && (
                  <div className="flex gap-1.5">
                    <button className={iconeBtn} title="Editar ministério" aria-label={`Editar ${a.nome}`} onClick={() => setEditArea({ id: a.id, nome: a.nome })}><IconeLapiz /></button>
                    <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Excluir ministério" aria-label={`Excluir ${a.nome}`} onClick={() => void excluir({ tipo: "area_excluir", id: a.id }, `o ministério ${a.nome}`)}><IconeX /></button>
                  </div>
                )}
              </div>
            )}
            <ul className="mt-2 divide-y divide-gray-100">
              {a.funcoes.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  {editFuncao?.id === f.id ? (
                    <span className="flex flex-1 flex-wrap items-center gap-2">
                      <input className={campo} aria-label="Nome da função" value={editFuncao.nome}
                        onChange={(e) => setEditFuncao({ ...editFuncao, nome: e.target.value })} />
                      <button className={botao} onClick={async () => { if (await enviar({ tipo: "funcao", id: f.id, areaId: a.id, nome: editFuncao.nome })) setEditFuncao(undefined); }}>Salvar</button>
                      <button className={botaoSecundario} onClick={() => setEditFuncao(undefined)}>Cancelar</button>
                    </span>
                  ) : (
                    <>
                      <span>{f.nome} <span className="text-sm text-gray-500">· {f.usuarios?.length ?? 0} pessoa(s)</span></span>
                      {podeFuncao(a.id) && (
                        <span className="flex gap-1.5">
                          <button className={iconeBtn} title="Editar função" aria-label={`Editar ${f.nome}`} onClick={() => setEditFuncao({ id: f.id, nome: f.nome })}><IconeLapiz /></button>
                          <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Excluir função" aria-label={`Excluir ${f.nome}`} onClick={() => void excluir({ tipo: "funcao_excluir", id: f.id }, `a função ${f.nome}`)}><IconeX /></button>
                        </span>
                      )}
                    </>
                  )}
                </li>
              ))}
              {a.funcoes.length === 0 && <li className="py-2 text-sm text-gray-500">Sem funções neste ministério.</li>}
            </ul>
            {podeFuncao(a.id) && (
            <div className="mt-3">
              {linhaNovo(a.id, "Nova função (ex.: Baixo)", "Adicionar", async () => {
                const nomeNova = (novo[a.id] ?? "").trim();
                if (nomeNova.length < 2) { setOk(false); setMsg("Informe o nome da função."); return; }
                await enviar({ tipo: "funcao", areaId: a.id, nome: nomeNova }, a.id);
              })}
            </div>
            )}
          </article>
        ))}
        {dados && dados.areas.length === 0 && <p className={cartao}>Nenhum ministério cadastrado.</p>}
        {gestor && linhaNovo("area", "Novo ministério (ex.: Louvor)", "Adicionar ministério", async () => {
          const nomeNovo = (novo.area ?? "").trim();
          if (nomeNovo.length < 2) { setOk(false); setMsg("Informe o nome do ministério."); return; }
          await enviar({ tipo: "area", nome: nomeNovo }, "area");
        })}
      </section>

      {/* ---------- Grupos ---------- */}
      <section className="space-y-3">
        <h2 className={tituloSecao}>Grupos de louvor</h2>
        <p className="text-sm text-gray-600">Grupos (ex.: Boa Obra, Altares) são selecionados no cadastro do culto. Abra “Membros” para adicionar/remover pessoas e definir o líder do grupo.</p>
        {dados?.grupos.map((g) => (
          <article key={g.id} className={`${cartao} flex flex-wrap items-center justify-between gap-2`}>
            {editGrupo?.id === g.id ? (
              <span className="flex flex-1 flex-wrap items-center gap-2">
                <input className={campo} aria-label="Nome do grupo" value={editGrupo.nome}
                  onChange={(e) => setEditGrupo({ ...editGrupo, nome: e.target.value })} />
                <button className={botao} onClick={async () => { if (await enviar({ tipo: "grupo", id: g.id, areaId: g.areaId, nome: editGrupo.nome })) setEditGrupo(undefined); }}>Salvar</button>
                <button className={botaoSecundario} onClick={() => setEditGrupo(undefined)}>Cancelar</button>
              </span>
            ) : (
              <>
                <span><strong>{g.nome}</strong> <span className="text-sm text-gray-500">· {g.area?.nome ?? ""} · {g.membros?.length ?? 0} membro(s)</span></span>
                {gestor && (
                  <span className="flex gap-1.5">
                    <button className={iconeBtn} title="Editar grupo" aria-label={`Editar ${g.nome}`} onClick={() => setEditGrupo({ id: g.id, nome: g.nome })}><IconeLapiz /></button>
                    <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Excluir grupo" aria-label={`Excluir ${g.nome}`} onClick={() => void excluir({ tipo: "grupo_excluir", id: g.id }, `o grupo ${g.nome}`)}><IconeX /></button>
                  </span>
                )}
              </>
            )}
            <details className="mt-3 w-full border-t border-gray-100 pt-2">
              <summary className="cursor-pointer font-semibold">Membros do grupo ({g.membros?.length ?? 0})</summary>
              {g.membros && g.membros.length > 0 ? (
                <ul className="mt-2 divide-y divide-gray-100">
                  {g.membros.map((m) => {
                    const u = dados?.usuarios.find((x) => x.id === m.usuarioId);
                    return (
                      <li key={m.usuarioId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium">{u?.nome ?? m.usuarioId}</span>
                        <span className="flex items-center gap-2">
                          <select aria-label={`Papel de ${u?.nome ?? ""} no grupo`} disabled={!podeMembrosDoGrupo(g.id)} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 shadow-sm disabled:opacity-60"
                            value={m.papel}
                            onChange={(e) => void enviar({ tipo: "grupo_membro", grupoId: g.id, usuarioId: m.usuarioId, membro: true, papel: e.target.value })}>
                            <option value="MEMBRO">Membro</option>
                            <option value="LIDER">Líder</option>
                          </select>
                          {podeMembrosDoGrupo(g.id) && (
                            <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Remover do grupo" aria-label={`Remover ${u?.nome ?? "pessoa"} do grupo`}
                              onClick={() => void excluir({ tipo: "grupo_membro", grupoId: g.id, usuarioId: m.usuarioId, membro: false, papel: "MEMBRO" }, `${u?.nome ?? "esta pessoa"} do grupo ${g.nome}`)}>
                              <IconeX />
                            </button>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-gray-500">Nenhum membro ainda — adicione abaixo (pode marcar vários de uma vez).</p>
              )}

              {podeMembrosDoGrupo(g.id) && (
              <div className="mt-3 border-t border-gray-100 pt-3">
                <h4 className="font-semibold">Adicionar vários membros</h4>
                <p className="mt-0.5 text-sm text-gray-600">Marque quantas pessoas quiser (cantores, instrumentistas…) e clique uma vez em “Adicionar selecionados”. O papel de cada um (membro/líder) é ajustado na lista acima.</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5">
                  {(dados?.usuarios ?? []).filter((u) => u.ativo && !g.membros?.some((m) => m.usuarioId === u.id)).map((u) => (
                    <label key={u.id} className="flex items-center gap-2">
                      <input type="checkbox" className="h-4 w-4"
                        checked={(selecaoMembros[g.id] ?? []).includes(u.id)}
                        onChange={(e) => setSelecaoMembros((p) => ({
                          ...p,
                          [g.id]: e.target.checked
                            ? [...(p[g.id] ?? []), u.id]
                            : (p[g.id] ?? []).filter((id) => id !== u.id),
                        }))} />
                      {u.nome}
                    </label>
                  ))}
                </div>
                {dados && dados.usuarios.filter((u) => u.ativo && !g.membros?.some((m) => m.usuarioId === u.id)).length === 0 && (
                  <p className="mt-2 text-sm text-gray-500">Todas as pessoas ativas já estão no grupo (ou não há pessoas ativas cadastradas).</p>
                )}
                <button className={`${botao} mt-3`} disabled={(selecaoMembros[g.id] ?? []).length === 0}
                  onClick={async () => {
                    const ids = selecaoMembros[g.id] ?? [];
                    if (ids.length && await enviar({ tipo: "grupo_membros_lote", grupoId: g.id, usuarioIds: ids, papel: "MEMBRO" }))
                      setSelecaoMembros((p) => ({ ...p, [g.id]: [] }));
                  }}>
                  Adicionar selecionados ({(selecaoMembros[g.id] ?? []).length})
                </button>
              </div>
              )}
            </details>
          </article>
        ))}
        {dados && dados.grupos.length === 0 && <p className={cartao}>Nenhum grupo cadastrado.</p>}
        {gestor && (
        <div className="flex flex-wrap gap-2">
          <select className="min-w-44 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2.5 shadow-sm" aria-label="Ministério do grupo"
            value={novo["grupo-area"] ?? ""} onChange={(e) => setNovo({ ...novo, "grupo-area": e.target.value })}>
            <option value="">Ministério…</option>
            {dados?.areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
          <input className={`${campo} flex-1`} placeholder="Novo grupo (ex.: Boa Obra)" value={novo["grupo-nome"] ?? ""}
            onChange={(e) => setNovo({ ...novo, "grupo-nome": e.target.value })} />
          <button className={botao} onClick={async () => {
            const areaId = novo["grupo-area"] ?? "";
            const nomeNovo = (novo["grupo-nome"] ?? "").trim();
            if (!areaId || nomeNovo.length < 2) { setOk(false); setMsg("Escolha o ministério e informe o nome do grupo."); return; }
            await enviar({ tipo: "grupo", areaId, nome: nomeNovo }, "grupo-nome");
          }}>Adicionar grupo</button>
        </div>
        )}
      </section>

      {/* ---------- Pessoas × funções ---------- */}
      <section className="space-y-3">
        <h2 className={tituloSecao}>Pessoas × funções</h2>
        <p className="text-sm text-gray-600">Marque as funções de cada pessoa. Isso define quem pode ser escalado (inclusive na escala manual) naquela função.</p>
        {dados?.usuarios.map((u) => (
          <details key={u.id} className={cartao}>
            <summary className="cursor-pointer font-bold">
              {u.nome}{!u.ativo && <span className={`${selo} ml-2 bg-gray-200 text-gray-600`}>Inativo</span>}{" "}
              <span className="font-normal text-gray-500">· {u.email} · {u.funcoes.length} função(ões)</span>
            </summary>
            <div className="mt-3 space-y-2">
              {dados.areas.map((a) => (
                <div key={a.id}>
                  <h4 className="font-semibold text-gray-700">{a.nome}</h4>
                  <div className="flex flex-wrap gap-x-5 gap-y-1">
                    {a.funcoes.map((f) => (
                      <label key={f.id} className="flex items-center gap-2">
                        <input type="checkbox" className="h-4 w-4" disabled={!u.ativo || !podeFuncao(a.id)}
                          checked={u.funcoes.some((x) => x.funcaoId === f.id)}
                          onChange={(e) => void enviar({ tipo: "atribuir_funcao", usuarioId: u.id, funcaoId: f.id, atribuido: e.target.checked })} />
                        {f.nome}
                      </label>
                    ))}
                    {a.funcoes.length === 0 && <span className="text-sm text-gray-500">Sem funções.</span>}
                  </div>
                </div>
              ))}
            </div>
          </details>
        ))}
        {dados && dados.usuarios.length === 0 && <p className={cartao}>Nenhuma pessoa cadastrada.</p>}
      </section>
    </main>
  );
}
