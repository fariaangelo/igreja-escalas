"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { botao, botaoSecundario, cartao, selo, iconeBtn, comBase } from "@/lib/ui";
import { IconeBaixo, IconeCima, IconeX } from "@/lib/icones";

type Escala = {
  id: string; usuarioId: string; funcaoId: string; status: string; motivo?: string | null;
  usuario: { nome: string };
};
type RepertorioItem = {
  id: string; ordem: number; tomUsado?: string | null;
  musica: { id: string; titulo: string; artista: string | null; tomOriginal: string | null };
};
type Evento = {
  id: string; titulo: string; dataHora: string; remoto?: boolean;
  vagas: { id?: string; funcaoId: string; quantidade: number; obrigatoria: boolean; funcao: { nome: string } }[];
  escalas: Escala[];
  grupos?: { grupoId: string }[];
  musicas?: RepertorioItem[];
  podeRepertorio?: boolean;
};
type Usuario = { id: string; nome: string; funcoes: { funcaoId: string }[] };
type MusicaDisp = { id: string; titulo: string; artista: string | null; tomOriginal: string | null };
type Dados = {
  eventos: Evento[]; usuarios: Usuario[]; musicas: MusicaDisp[];
  euId: string; podeGerar: boolean; podeEscalar: boolean; gestor?: boolean;
};

const quando = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const STATUS: Record<string, { texto: string; classe: string }> = {
  PENDENTE: { texto: "Pendente", classe: "bg-amber-100 text-amber-800" },
  CONFIRMADO: { texto: "Confirmado", classe: "bg-emerald-100 text-emerald-800" },
  RECUSADO: { texto: "Recusado", classe: "bg-red-100 text-red-800" },
};

export default function Escalas() {
  const [mes, setMes] = useState(() => new Date().toLocaleDateString("sv-SE").slice(0, 7));
  const [dados, setDados] = useState<Dados>();
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [selecionado, setSelecionado] = useState<Record<string, string>>({});
  const [musicaSelecionada, setMusicaSelecionada] = useState<Record<string, string>>({});

  const carregar = useCallback(async () => {
    if (!mes) return;
    const r = await fetchApi(`/api/escalas?mes=${mes}`);
    if (r.status === 401) return void (window.location.href = comBase("/login"));
    if (r.ok) setDados(await r.json());
    else { setOk(false); setMsg("Não foi possível carregar a escala."); }
  }, [mes]);
  useEffect(() => { carregar(); }, [carregar]);

  async function enviarAcao(corpo: object, sucesso: string): Promise<boolean> {
    const r = await postJson("/api/escalas", corpo);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setOk(false);
      setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível concluir.");
      await carregar();
      return false;
    }
    setOk(true); setMsg(sucesso);
    await carregar();
    return true;
  }

  async function gerar() {
    setOk(true); setMsg("Gerando...");
    const r = await postJson("/api/escalas", { acao: "gerar", mes });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro || "Não foi possível gerar."); }
    else setMsg(`${j.criados} culto(s) criado(s).`);
    await carregar();
  }

  async function atribuir(e: Evento, funcaoId: string) {
    const usuarioId = selecionado[`${e.id}:${funcaoId}`];
    if (!usuarioId) { setOk(false); setMsg("Escolha uma pessoa para atribuir."); return; }
    if (await enviarAcao({ acao: "atribuir", eventoId: e.id, usuarioId, funcaoId }, "Pessoa escalada."))
      setSelecionado((p) => ({ ...p, [`${e.id}:${funcaoId}`]: "" }));
  }

  async function ajustarQtd(e: Evento, funcaoId: string, quantidade: number) {
    await enviarAcao({ acao: "ajustar_vaga", eventoId: e.id, funcaoId, quantidade }, "Quantidade de vagas atualizada.");
  }

  async function remover(escala: Escala, funcaoNome: string) {
    if (window.confirm(`Remover ${escala.usuario.nome} de ${funcaoNome}?`))
      await enviarAcao({ acao: "remover", escalaId: escala.id }, "Pessoa removida da escala.");
  }

  async function adicionarMusica(e: Evento) {
    const musicaId = musicaSelecionada[e.id];
    if (!musicaId) { setOk(false); setMsg("Escolha um louvor para adicionar."); return; }
    if (await enviarAcao({ acao: "repertorio_adicionar", eventoId: e.id, musicaId }, "Louvor adicionado ao culto."))
      setMusicaSelecionada((p) => ({ ...p, [e.id]: "" }));
  }

  async function removerMusica(item: RepertorioItem) {
    if (window.confirm(`Remover “${item.musica.titulo}” do repertório deste culto?`))
      await enviarAcao({ acao: "repertorio_remover", eventoMusicaId: item.id }, "Louvor removido do culto.");
  }

  async function moverMusica(item: RepertorioItem, direcao: -1 | 1) {
    await enviarAcao({ acao: "repertorio_mover", eventoMusicaId: item.id, direcao }, "Ordem dos louvores atualizada.");
  }

  async function responder(escala: Escala, status: "CONFIRMADO" | "RECUSADO" | "PENDENTE") {
    let motivo: string | undefined;
    if (status === "RECUSADO") {
      const m = window.prompt("Motivo da recusa (opcional):");
      if (m === null) return;
      motivo = m || undefined;
    }
    await enviarAcao(
      { acao: "responder", escalaId: escala.id, status, motivo },
      status === "CONFIRMADO" ? "Escala confirmada." : status === "RECUSADO" ? "Escala recusada." : "Resposta refeita.",
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-[#1e3a8a]">Escalas</h1>

      <section className={`${cartao} flex flex-wrap items-end gap-3`}>
        <div className="min-w-44 flex-1">
          <label className="block text-sm font-semibold text-gray-700" htmlFor="mes">Mês</label>
          <input id="mes" type="month" className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 shadow-sm"
            value={mes} onChange={(e) => setMes(e.target.value)} />
        </div>
        {dados?.podeGerar && (
          <button onClick={() => void gerar()} className={botao}>Gerar escala do mês</button>
        )}
      </section>
      {msg && (
        <p role="status" className={ok
          ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"
          : "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"}>{msg}</p>
      )}

      {dados?.eventos.length === 0 && <p className={cartao}>Nenhum culto neste mês. {dados.podeGerar ? "Use “Gerar escala do mês” para criar os cultos a partir dos modelos." : ""}</p>}
      {dados?.eventos.map((e) => (
        <section key={e.id} className={cartao}>
          <h2 className="text-lg font-bold">{e.titulo}
            {e.remoto && <span className={`${selo} ml-2 bg-sky-100 text-sky-800`}>Online</span>}
          </h2>
          <p className="text-sm text-gray-600">{quando.format(new Date(e.dataHora))}</p>
          <div className="mt-3 space-y-2.5">
            {e.vagas.map((v) => {
              const daFuncao = e.escalas.filter((x) => x.funcaoId === v.funcaoId);
              const completa = daFuncao.length >= (v.quantidade ?? 1);
              const candidatos = (dados.usuarios ?? []).filter((u) =>
                u.funcoes.some((f) => f.funcaoId === v.funcaoId) && !daFuncao.some((x) => x.usuarioId === u.id));
              const chave = `${e.id}:${v.funcaoId}`;
              return (
                <div key={v.funcaoId} className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-bold">
                      {v.funcao.nome}
                      {v.obrigatoria && <span className="ml-1 text-xs font-semibold text-red-600">obrigatória</span>}
                      <span className="ml-2 text-sm font-normal text-gray-500">{daFuncao.length}/{v.quantidade ?? 1}</span>
                      {dados.podeEscalar && (
                        <span className="ml-2 inline-flex items-center gap-1 align-middle">
                          <button className="rounded-md border border-gray-300 bg-white px-2 py-0.5 text-sm font-bold disabled:opacity-40"
                            disabled={daFuncao.length >= (v.quantidade ?? 1)}
                            title={`Diminuir vagas de ${v.funcao.nome}`} aria-label={`Diminuir vagas de ${v.funcao.nome}`}
                            onClick={() => void ajustarQtd(e, v.funcaoId, Math.max(1, (v.quantidade ?? 1) - 1))}>−</button>
                          <button className="rounded-md border border-gray-300 bg-white px-2 py-0.5 text-sm font-bold disabled:opacity-40"
                            disabled={(v.quantidade ?? 1) >= 20}
                            title={`Aumentar vagas de ${v.funcao.nome}`} aria-label={`Aumentar vagas de ${v.funcao.nome}`}
                            onClick={() => void ajustarQtd(e, v.funcaoId, Math.min(20, (v.quantidade ?? 1) + 1))}>+</button>
                        </span>
                      )}
                    </p>
                    {daFuncao.length === 0 && (
                      <span className={v.obrigatoria ? "font-semibold text-red-700" : "font-semibold text-gray-500"}>Em aberto</span>
                    )}
                  </div>
                  {daFuncao.length > 0 && (
                    <ul className="mt-1.5 space-y-1.5">
                      {daFuncao.map((x) => {
                        const st = STATUS[x.status] ?? STATUS.PENDENTE;
                        const minha = dados.euId === x.usuarioId;
                        return (
                          <li key={x.id} className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{x.usuario.nome}</span>
                            <span className={`${selo} ${st.classe}`}>{st.texto}</span>
                            {x.status === "RECUSADO" && x.motivo && <span className="text-sm text-red-700">“{x.motivo}”</span>}
                            {minha && x.status === "PENDENTE" && (
                              <span className="flex gap-1.5">
                                <button className="rounded-md bg-emerald-600 px-2.5 py-1 text-sm font-semibold text-white hover:bg-emerald-700"
                                  onClick={() => void responder(x, "CONFIRMADO")}>Confirmar</button>
                                <button className="rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                                  onClick={() => void responder(x, "RECUSADO")}>Recusar</button>
                              </span>
                            )}
                            {minha && x.status !== "PENDENTE" && (
                              <button className="text-sm font-semibold text-gray-600 underline"
                                onClick={() => void responder(x, "PENDENTE")}>Refazer resposta</button>
                            )}
                            {dados.podeEscalar && (
                              <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Remover da escala" aria-label={`Remover ${x.usuario.nome} de ${v.funcao.nome}`}
                                onClick={() => void remover(x, v.funcao.nome)}>
                                <IconeX />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {dados.podeEscalar && !completa && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <select aria-label={`Pessoa para ${v.funcao.nome}`}
                        className="min-w-48 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm"
                        value={selecionado[chave] ?? ""}
                        onChange={(ev) => setSelecionado((p) => ({ ...p, [chave]: ev.target.value }))}>
                        <option value="">Escolher pessoa com {v.funcao.nome}…</option>
                        {candidatos.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                      </select>
                      <button className={botaoSecundario} onClick={() => void atribuir(e, v.funcaoId)}>Atribuir</button>
                    </div>
                  )}
                  {dados.podeEscalar && completa && <p className="mt-1.5 text-sm text-gray-500">Vaga completa.</p>}
                  {dados.podeEscalar && !completa && candidatos.length === 0 && (
                    <p className="mt-1.5 text-sm text-amber-700">Nenhuma pessoa com esta função disponível — atribua a função em Configurações → Pessoas × funções.</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 border-t border-gray-100 pt-3">
            <h3 className="font-bold text-[#1e3a8a]">Louvores do culto ({e.musicas?.length ?? 0})</h3>
            {(e.musicas?.length ?? 0) > 0 ? (
              <ol className="mt-2 space-y-1.5">
                {e.musicas!.map((item, idx) => (
                  <li key={item.id} className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2">
                    <span className="w-6 shrink-0 font-bold text-gray-500">{idx + 1}.</span>
                    <span className="min-w-0 flex-1">
                      <a href={comBase(`/musicas/${item.musica.id}`)} className="font-semibold text-indigo-800 hover:underline">
                        {item.musica.titulo}
                      </a>
                      {item.musica.artista && <span className="text-gray-600"> · {item.musica.artista}</span>}
                      {(item.tomUsado || item.musica.tomOriginal) && (
                        <span className="text-gray-500"> · Tom {item.tomUsado || item.musica.tomOriginal}</span>
                      )}
                    </span>
                    {e.podeRepertorio && (
                      <span className="flex shrink-0 gap-1">
                        <button className={`${iconeBtn} p-1.5`} title="Subir na ordem" aria-label={`Subir ${item.musica.titulo}`}
                          disabled={idx === 0} onClick={() => void moverMusica(item, -1)}>
                          <IconeCima />
                        </button>
                        <button className={`${iconeBtn} p-1.5`} title="Descer na ordem" aria-label={`Descer ${item.musica.titulo}`}
                          disabled={idx === (e.musicas!.length - 1)} onClick={() => void moverMusica(item, 1)}>
                          <IconeBaixo />
                        </button>
                        <button className={`${iconeBtn} p-1.5 text-red-600 hover:bg-red-50`} title="Remover do culto" aria-label={`Remover ${item.musica.titulo} do culto`}
                          onClick={() => void removerMusica(item)}>
                          <IconeX />
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-1 text-sm text-gray-500">Nenhum louvor atribuído ainda.</p>
            )}
            {e.podeRepertorio && (
              <>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <select aria-label="Louvor para adicionar ao culto"
                    className="min-w-52 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm"
                    value={musicaSelecionada[e.id] ?? ""}
                    onChange={(ev) => setMusicaSelecionada((p) => ({ ...p, [e.id]: ev.target.value }))}>
                    <option value="">Escolher louvor…</option>
                    {(dados.musicas ?? []).filter((m) => !(e.musicas ?? []).some((x) => x.musica.id === m.id))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.titulo}{m.artista ? ` — ${m.artista}` : ""}
                        </option>
                      ))}
                  </select>
                  <button className={botaoSecundario} onClick={() => void adicionarMusica(e)}>Adicionar louvor</button>
                </div>
                {(dados.musicas ?? []).filter((m) => !(e.musicas ?? []).some((x) => x.musica.id === m.id)).length === 0 && (
                  <p className="mt-1.5 text-sm text-gray-500">
                    {(dados.musicas ?? []).length === 0
                      ? "Nenhuma música visível para você ainda — cadastre/importe músicas primeiro."
                      : "Todas as músicas disponíveis já estão neste repertório."}
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      ))}
      <p><button className={botaoSecundario} onClick={() => void carregar()}>Recarregar</button></p>
    </main>
  );
}
