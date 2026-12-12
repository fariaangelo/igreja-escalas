"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { botao, botaoSecundario, cartao, selo, iconeBtn, comBase } from "@/lib/ui";
import { IconeBaixo, IconeCima, IconeLapiz, IconeX } from "@/lib/icones";
import { ehFuncaoVocal } from "@/lib/vocal";
import { MODALIDADES_CULTO, rotuloModalidadeCulto, classeModalidadeCulto, type ModalidadeCulto } from "@/lib/modalidade";

type Escala = {
  id: string; usuarioId: string; funcaoId: string; grupoId?: string | null; status: string; motivo?: string | null;
  usuario: { nome: string };
  grupo?: { nome: string } | null;
};
type RepertorioItem = {
  id: string; ordem: number; tomUsado?: string | null; grupoId?: string | null;
  musica: { id: string; titulo: string; artista: string | null; tomOriginal: string | null };
};
type Evento = {
  id: string; titulo: string; dataHora: string; modalidade?: ModalidadeCulto; santaCeia?: boolean; modeloId?: string | null;
  local?: string | null; linkTransmissao?: string | null; observacoes?: string | null;
  vagas: { id?: string; funcaoId: string; quantidade: number; obrigatoria: boolean; funcao: { nome: string } }[];
  escalas: Escala[];
  grupos?: { grupoId: string; ordem?: number }[];
  musicas?: RepertorioItem[];
  podeRepertorio?: boolean;
};
type Usuario = {
  id: string; nome: string;
  funcoes: { funcaoId: string }[];
  gruposMembro?: { grupoId: string }[];
};
type MusicaDisp = {
  id: string; titulo: string; artista: string | null; tomOriginal: string | null;
  grupos?: { grupoId: string }[];
};
type ModeloRef = { id: string; nome: string; diaSemana: number; hora: string; modalidade?: ModalidadeCulto; santaCeia?: boolean };
type FuncaoRef = { id: string; nome: string; areaId: string; area: { nome: string } };
type Dados = {
  eventos: Evento[]; usuarios: Usuario[]; musicas: MusicaDisp[]; grupos: { id: string; nome: string }[];
  modelos?: ModeloRef[]; funcoes?: FuncaoRef[];
  euId: string; podeGerar: boolean; podeEscalar: boolean; gestor?: boolean;
  periodo?: { inicio: string; fim: string };
};
const DIAS_SEMANA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const diaLocal = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(d);
const horaLocal = (d: Date) => new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo",
}).format(d);
const quando = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const STATUS: Record<string, { texto: string; classe: string }> = {
  PENDENTE: { texto: "Pendente", classe: "bg-amber-100 text-amber-800" },
  CONFIRMADO: { texto: "Confirmado", classe: "bg-emerald-100 text-emerald-800" },
  RECUSADO: { texto: "Recusado", classe: "bg-red-100 text-red-800" },
};

export default function Escalas() {
  const [dados, setDados] = useState<Dados>();
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);
  const [selecionado, setSelecionado] = useState<Record<string, string>>({});
  const [funcaoParaAdicionar, setFuncaoParaAdicionar] = useState<Record<string, string>>({});
  const [musicaSelecionada, setMusicaSelecionada] = useState<Record<string, string>>({});
  const [diaSelecionado, setDiaSelecionado] = useState("");
  const [editandoEvento, setEditandoEvento] = useState<string | null>(null);
  const [formEvento, setFormEvento] = useState<{ data: string; hora: string; titulo: string; santaCeia: boolean; modalidade: ModalidadeCulto; local: string; linkTransmissao: string; observacoes: string }>(
    { data: "", hora: "", titulo: "", santaCeia: false, modalidade: "PRESENCIAL", local: "", linkTransmissao: "", observacoes: "" },
  );
  const [novoCultoAberto, setNovoCultoAberto] = useState(false);
  const [novoCulto, setNovoCulto] = useState<{ modeloId: string; titulo: string; data: string; hora: string; santaCeia: boolean; modalidade: ModalidadeCulto; local: string; observacoes: string }>(
    { modeloId: "", titulo: "", data: "", hora: "19:30", santaCeia: false, modalidade: "PRESENCIAL", local: "", observacoes: "" },
  );

  const carregar = useCallback(async () => {
    const r = await fetchApi("/api/escalas");
    if (r.status === 401) return void (window.location.href = comBase("/login"));
    if (r.ok) setDados(await r.json());
    else { setOk(false); setMsg("Não foi possível carregar a escala."); }
  }, []);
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
    const r = await postJson("/api/escalas", { acao: "gerar" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro || "Não foi possível gerar."); }
    else setMsg(`${j.criados} culto(s) criado(s) nas próximas 4 semanas.${j.vagasAdicionadas ? ` ${j.vagasAdicionadas} vaga(s) adicionada(s) a cultos já gerados.` : ""}`);
    await carregar();
  }

  function abrirNovoCulto() {
    const modelo = dados?.modelos?.[0];
    setNovoCulto({
      modeloId: modelo?.id ?? "", titulo: modelo?.nome ?? "",
      data: diaLocal(new Date()), hora: modelo?.hora ?? "19:30", santaCeia: !!modelo?.santaCeia,
      modalidade: modelo?.modalidade ?? "PRESENCIAL", local: "", observacoes: "",
    });
    setNovoCultoAberto((v) => !v);
  }

  function selecionarModeloNovo(modeloId: string) {
    const modelo = dados?.modelos?.find((m) => m.id === modeloId);
    setNovoCulto((p) => ({
      ...p, modeloId,
      titulo: modelo?.nome ?? p.titulo,
      hora: modelo?.hora ?? p.hora,
      santaCeia: !!modelo?.santaCeia,
      modalidade: modelo?.modalidade ?? "PRESENCIAL",
    }));
  }

  async function criarCultoAvulso() {
    if (!novoCulto.modeloId) { setOk(false); setMsg("Escolha o culto-modelo para copiar grupos e vagas."); return; }
    if (novoCulto.titulo.trim().length < 2) { setOk(false); setMsg("Informe o título do culto."); return; }
    if (!novoCulto.data || !novoCulto.hora) { setOk(false); setMsg("Informe data e horário do culto."); return; }
    if (await enviarAcao({
      acao: "criar_evento", modeloId: novoCulto.modeloId, titulo: novoCulto.titulo.trim(),
      data: novoCulto.data, hora: novoCulto.hora, santaCeia: novoCulto.santaCeia, modalidade: novoCulto.modalidade,
      local: novoCulto.local.trim() || null, observacoes: novoCulto.observacoes.trim() || null,
    }, "Culto cadastrado na programação.")) {
      setNovoCultoAberto(false);
      setDiaSelecionado(novoCulto.data);
    }
  }

  async function excluirCulto(e: Evento) {
    if (!window.confirm(`Excluir “${e.titulo}” (${diaLocal(new Date(e.dataHora))}) da programação?\n\nEle sai da escala e não voltará ao gerar as próximas 4 semanas. Para mudar de dia sem perder a escala, use Editar → alterar a data.`)) return;
    if (await enviarAcao({ acao: "excluir_evento", eventoId: e.id }, "Culto excluído da programação.")) setDiaSelecionado("");
  }

  async function atribuir(e: Evento, funcaoId: string) {
    const usuarioId = selecionado[`${e.id}:${funcaoId}`];
    if (!usuarioId) { setOk(false); setMsg("Escolha uma pessoa para atribuir."); return; }
    if (await enviarAcao({ acao: "atribuir", eventoId: e.id, usuarioId, funcaoId }, "Pessoa escalada."))
      setSelecionado((p) => ({ ...p, [`${e.id}:${funcaoId}`]: "" }));
  }

  async function atribuirVocal(e: Evento, grupoId: string) {
    const vagaVocal = e.vagas.find((v) => ehFuncaoVocal(v.funcao.nome));
    if (!vagaVocal) { setOk(false); setMsg("Este culto não tem vaga de Vocal. Cadastre a função Vocal no culto-modelo."); return; }
    const chave = `${e.id}:vocal:${grupoId}`;
    const usuarioId = selecionado[chave];
    if (!usuarioId) { setOk(false); setMsg("Escolha um vocal deste grupo para adicionar."); return; }
    if (await enviarAcao(
      { acao: "atribuir", eventoId: e.id, usuarioId, funcaoId: vagaVocal.funcaoId, grupoId },
      "Vocal adicionado ao grupo.",
    )) setSelecionado((p) => ({ ...p, [chave]: "" }));
  }

  async function ajustarQtd(e: Evento, funcaoId: string, quantidade: number) {
    await enviarAcao({ acao: "ajustar_vaga", eventoId: e.id, funcaoId, quantidade }, "Quantidade de vagas atualizada.");
  }

  async function adicionarFuncaoAoCulto(e: Evento) {
    const funcaoId = funcaoParaAdicionar[e.id];
    if (!funcaoId) { setOk(false); setMsg("Escolha a função/instrumento para adicionar a este culto."); return; }
    if (await enviarAcao({ acao: "adicionar_vaga", eventoId: e.id, funcaoId }, "Função adicionada a este culto. Agora é só atribuir a pessoa."))
      setFuncaoParaAdicionar((p) => ({ ...p, [e.id]: "" }));
  }

  async function remover(escala: Escala, funcaoNome: string) {
    if (window.confirm(`Remover ${escala.usuario.nome} de ${funcaoNome}?`))
      await enviarAcao({ acao: "remover", escalaId: escala.id }, "Pessoa removida da escala.");
  }

  async function adicionarMusica(e: Evento, grupoId: string) {
    const chaveSel = `${e.id}:${grupoId}`;
    const musicaId = musicaSelecionada[chaveSel];
    if (!musicaId) { setOk(false); setMsg("Escolha um louvor para adicionar."); return; }
    if (await enviarAcao({ acao: "repertorio_adicionar", eventoId: e.id, musicaId, grupoId }, "Louvor adicionado ao culto."))
      setMusicaSelecionada((p) => ({ ...p, [chaveSel]: "" }));
  }

  async function definirGrupos(e: Evento, grupoId: string, marcado: boolean) {
    const atuais = (e.grupos ?? []).map((g) => g.grupoId);
    const grupoIds = marcado ? [...atuais, grupoId] : atuais.filter((id) => id !== grupoId);
    await enviarAcao({ acao: "definir_grupos", eventoId: e.id, grupoIds }, "Grupos do culto atualizados.");
  }

  async function moverGrupo(e: Evento, grupoId: string, direcao: -1 | 1) {
    const grupoIds = (e.grupos ?? []).map((g) => g.grupoId);
    const indice = grupoIds.indexOf(grupoId);
    const outro = indice + direcao;
    if (indice < 0 || outro < 0 || outro >= grupoIds.length) return;
    [grupoIds[indice], grupoIds[outro]] = [grupoIds[outro], grupoIds[indice]];
    await enviarAcao({ acao: "reordenar_grupos", eventoId: e.id, grupoIds }, "Ordem de apresentação dos grupos atualizada.");
  }

  async function removerMusica(item: RepertorioItem) {
    if (window.confirm(`Remover “${item.musica.titulo}” do repertório deste culto?`))
      await enviarAcao({ acao: "repertorio_remover", eventoMusicaId: item.id }, "Louvor removido do culto.");
  }

  async function moverMusica(item: RepertorioItem, direcao: -1 | 1) {
    await enviarAcao({ acao: "repertorio_mover", eventoMusicaId: item.id, direcao }, "Ordem dos louvores atualizada.");
  }

  function abrirDia(chaveDia: string) {
    setDiaSelecionado(chaveDia);
    setTimeout(() => document.getElementById("detalhe-dia")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  function abrirEdicao(e: Evento) {
    setEditandoEvento(e.id);
    const d = new Date(e.dataHora);
    setFormEvento({
      data: diaLocal(d), hora: horaLocal(d), titulo: e.titulo, santaCeia: !!e.santaCeia, modalidade: e.modalidade ?? "PRESENCIAL",
      local: e.local ?? "", linkTransmissao: e.linkTransmissao ?? "", observacoes: e.observacoes ?? "",
    });
    setMsg("");
  }

  async function salvarEdicao(e: Evento) {
    if (await enviarAcao({
      acao: "editar_evento", eventoId: e.id, titulo: formEvento.titulo, data: formEvento.data, hora: formEvento.hora, santaCeia: formEvento.santaCeia, modalidade: formEvento.modalidade,
      local: formEvento.local.trim() || null, linkTransmissao: formEvento.linkTransmissao.trim() || null,
      observacoes: formEvento.observacoes.trim() || null,
    }, "Culto atualizado.")) {
      // Se o culto foi movido (ex.: exceção em outro dia), já abre o novo dia.
      setDiaSelecionado(formEvento.data);
      setEditandoEvento(null);
    }
  }

  const campoEvento = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm";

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

  function linhaRepertorio(e: Evento, item: RepertorioItem, idx: number, total: number) {
    return (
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
              disabled={idx === total - 1} onClick={() => void moverMusica(item, 1)}>
              <IconeBaixo />
            </button>
            <button className={`${iconeBtn} p-1.5 text-red-600 hover:bg-red-50`} title="Remover do culto" aria-label={`Remover ${item.musica.titulo} do culto`}
              onClick={() => void removerMusica(item)}>
              <IconeX />
            </button>
          </span>
        )}
      </li>
    );
  }

  const hojeChave = diaLocal(new Date());
  const agoraMs = Date.now();
  // Defesa na tela: mesmo que a página fique aberta, culto já passado some da lista.
  const eventosFuturos = (dados?.eventos ?? []).filter((e) => new Date(e.dataHora).getTime() >= agoraMs);
  const eventosPorDia = new Map<string, Evento[]>();
  for (const e of eventosFuturos) {
    const k = diaLocal(new Date(e.dataHora));
    eventosPorDia.set(k, [...(eventosPorDia.get(k) ?? []), e]);
  }
  // Só dias com culto: derivados dos eventos (inclui excepcionais em qualquer dia da semana).
  const diasComCultos = [...eventosPorDia.keys()].sort();
  const eventosVisiveis = diaSelecionado
    ? eventosFuturos.filter((e) => diaLocal(new Date(e.dataHora)) === diaSelecionado)
    : eventosFuturos;
  // Variaveis seguras p/ uso dentro dos callbacks (dados pode ser undefined antes do fetch)
  const usuariosEscala = dados?.usuarios ?? [];
  const musicasDisp = dados?.musicas ?? [];
  const gruposTodos = dados?.grupos ?? [];
  const funcoesCatalogo = dados?.funcoes ?? [];
  const podeEscalarEsc = dados?.podeEscalar ?? false;
  const formatarDiaCurto = (iso: string) => new Intl.DateTimeFormat("pt-BR", {
    weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo",
  }).format(new Date(`${iso}T12:00:00-03:00`));
  const formatarDiaLongo = (iso: string) => new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo",
  }).format(new Date(`${iso}T12:00:00-03:00`));
  const periodoTexto = dados?.periodo
    ? `${formatarDiaCurto(dados.periodo.inicio)} a ${formatarDiaCurto(dados.periodo.fim)}`
    : "próximas 4 semanas";

  function linhaEscalaSimples(x: Escala, rotuloEscala: string) {
    const st = STATUS[x.status] ?? STATUS.PENDENTE;
    const minha = dados?.euId === x.usuarioId;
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
        {podeEscalarEsc && (
          <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Remover da escala" aria-label={`Remover ${x.usuario.nome} de ${rotuloEscala}`}
            onClick={() => void remover(x, rotuloEscala)}>
            <IconeX />
          </button>
        )}
      </li>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-[#1e3a8a]">Escalas</h1>

      <section className={`${cartao} flex flex-wrap items-end gap-3`}>
        <div className="min-w-44 flex-1">
          <h2 className="text-base font-bold text-[#1e3a8a]">Próximas 4 semanas</h2>
          <p className="text-sm text-gray-600 capitalize">{periodoTexto}</p>
          <p className="text-sm text-gray-500">Somente dias com culto — cultos já realizados não aparecem.</p>
        </div>
        {dados?.podeGerar && (
          <span className="flex flex-wrap gap-2">
            <button onClick={() => void gerar()} className={botao}>Gerar próximas 4 semanas</button>
            <button onClick={abrirNovoCulto} className={botaoSecundario} aria-expanded={novoCultoAberto}>Novo culto avulso</button>
          </span>
        )}
      </section>

      {dados?.gestor && novoCultoAberto && (
        <section className={`${cartao} space-y-3`} aria-label="Novo culto avulso">
          <div>
            <h2 className="text-base font-bold text-[#1e3a8a]">Novo culto avulso</h2>
            <p className="text-sm text-gray-600">
              Para feriados e exceções: escolha o culto-modelo (copia grupos e vagas), ajuste nome, data, horário e Santa Ceia.
              Para mover um culto já gerado sem duplicar, use o lápis Editar no próprio culto.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="novo-modelo">Culto-modelo</label>
              <select id="novo-modelo" className={campoEvento} value={novoCulto.modeloId}
                onChange={(e) => selecionarModeloNovo(e.target.value)}>
                <option value="">Escolha o modelo…</option>
                {(dados.modelos ?? []).map((m) => (
                  <option key={m.id} value={m.id}>{m.nome} ({DIAS_SEMANA_CURTO[m.diaSemana]} {m.hora}){m.santaCeia ? " · Santa Ceia" : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="novo-titulo">Nome do culto</label>
              <input id="novo-titulo" className={campoEvento} value={novoCulto.titulo}
                onChange={(e) => setNovoCulto({ ...novoCulto, titulo: e.target.value })} placeholder="Ex.: Culto de Natal" />
              <label className="mt-2 flex items-center gap-2 font-medium">
                <input type="checkbox" className="h-5 w-5" checked={novoCulto.santaCeia}
                  onChange={(e) => setNovoCulto({ ...novoCulto, santaCeia: e.target.checked })} />
                Santa Ceia neste culto
              </label>
              <label className="mt-2 block text-sm font-semibold text-gray-700" htmlFor="novo-modalidade">Modalidade</label>
              <select id="novo-modalidade" className={campoEvento} value={novoCulto.modalidade}
                onChange={(e) => setNovoCulto({ ...novoCulto, modalidade: e.target.value as ModalidadeCulto })}>
                {MODALIDADES_CULTO.map((m) => <option key={m} value={m}>{rotuloModalidadeCulto[m]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="novo-data">Data</label>
              <input id="novo-data" type="date" className={campoEvento} value={novoCulto.data}
                onChange={(e) => setNovoCulto({ ...novoCulto, data: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="novo-hora">Horário</label>
              <input id="novo-hora" type="time" className={campoEvento} value={novoCulto.hora}
                onChange={(e) => setNovoCulto({ ...novoCulto, hora: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="novo-local">Local (opcional)</label>
              <input id="novo-local" className={campoEvento} value={novoCulto.local}
                onChange={(e) => setNovoCulto({ ...novoCulto, local: e.target.value })} placeholder="Ex.: Templo principal" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="novo-obs">Observações (opcional)</label>
              <input id="novo-obs" className={campoEvento} value={novoCulto.observacoes}
                onChange={(e) => setNovoCulto({ ...novoCulto, observacoes: e.target.value })} placeholder="Ex.: antecipado por causa do feriado" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={botao} onClick={() => void criarCultoAvulso()}>Cadastrar culto</button>
            <button className={botaoSecundario} onClick={() => setNovoCultoAberto(false)}>Cancelar</button>
          </div>
        </section>
      )}

      <section className={`${cartao} space-y-2`} aria-label="Dias com culto nas próximas 4 semanas">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[#1e3a8a]">Dias com culto</h2>
          <span className="text-xs text-gray-500">Clique num dia para abrir os cultos dele abaixo.</span>
        </div>
        {!dados ? (
          <p className="text-sm text-gray-600">Carregando…</p>
        ) : diasComCultos.length === 0 ? (
          <p className="text-sm text-gray-600">
            Nenhum culto nas próximas 4 semanas.
            {dados.podeGerar ? " Use “Gerar próximas 4 semanas” para criar os cultos a partir dos modelos." : ""}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {diasComCultos.map((chaveDia) => {
              const doDia = eventosPorDia.get(chaveDia) ?? [];
              const selecionado = diaSelecionado === chaveDia;
              return (
                <button key={chaveDia} type="button" onClick={() => abrirDia(chaveDia)}
                  aria-label={`${formatarDiaLongo(chaveDia)}: ${doDia.map((x) => x.titulo).join(", ")}`}
                  aria-pressed={selecionado}
                  className={`min-h-20 rounded-xl border p-3 text-left align-top transition ${
                    selecionado ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500" : "border-gray-200 hover:border-indigo-400 hover:bg-gray-50"
                  }`}>
                  <span className={`block capitalize ${chaveDia === hojeChave ? "font-extrabold text-indigo-700" : "font-bold text-gray-800"}`}>
                    {formatarDiaLongo(chaveDia)}
                    {chaveDia === hojeChave && <span className={`${selo} ml-2 bg-indigo-100 text-indigo-800`}>hoje</span>}
                  </span>
                  {doDia.slice(0, 3).map((ev) => (
                    <span key={ev.id} className="mt-1 block truncate text-sm text-gray-600">
                      {horaLocal(new Date(ev.dataHora))} · {ev.titulo}{ev.santaCeia ? " · Santa Ceia" : ""}{ev.modalidade && ev.modalidade !== "PRESENCIAL" ? ` · ${rotuloModalidadeCulto[ev.modalidade]}` : ""}
                    </span>
                  ))}
                  {doDia.length > 3 && <span className="mt-1 block text-xs font-semibold text-gray-500">+{doDia.length - 3} culto(s)</span>}
                </button>
              );
            })}
          </div>
        )}
      </section>
      {msg && (
        <p role="status" className={ok
          ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"
          : "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"}>{msg}</p>
      )}

      {diaSelecionado && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold capitalize text-[#1e3a8a]">
            {new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(`${diaSelecionado}T12:00:00-03:00`))}
          </h2>
          <button className={botaoSecundario} onClick={() => setDiaSelecionado("")}>Ver todas as 4 semanas</button>
        </div>
      )}
      {diaSelecionado && eventosVisiveis.length === 0 && dados && (
        <p className={cartao}>Nenhum culto neste dia nas próximas 4 semanas.</p>
      )}
      <div id="detalhe-dia" className="space-y-5 scroll-mt-36">
      {eventosVisiveis.map((e) => (
        <section key={e.id} className={cartao}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold">{e.titulo}
                {e.modalidade && <span className={`${selo} ml-2 ${classeModalidadeCulto(e.modalidade)}`}>{rotuloModalidadeCulto[e.modalidade]}</span>}
                {e.santaCeia && <span className={`${selo} ml-2 bg-amber-100 text-amber-800`}>Santa Ceia</span>}
              </h2>
              <p className="text-sm text-gray-600">{quando.format(new Date(e.dataHora))}</p>
              {e.local && <p className="text-sm text-gray-600">Local: {e.local}</p>}
              {e.linkTransmissao && (
                <p className="text-sm">
                  <a className="text-indigo-700 underline" href={e.linkTransmissao} target="_blank" rel="noreferrer">Link da transmissão</a>
                </p>
              )}
              {e.observacoes && <p className="text-sm whitespace-pre-wrap text-gray-600">{e.observacoes}</p>}
            </div>
            <span className="flex shrink-0 gap-1.5">
              {e.podeRepertorio && editandoEvento !== e.id && (
                <button className={iconeBtn} title="Editar nome, data, horário e Santa Ceia" aria-label={`Editar ${e.titulo}`}
                  onClick={() => abrirEdicao(e)}>
                  <IconeLapiz />
                </button>
              )}
              {dados?.gestor && editandoEvento !== e.id && (
                <button className={`${iconeBtn} text-red-600 hover:bg-red-50`} title="Excluir culto da programação"
                  aria-label={`Excluir ${e.titulo} da programação`} onClick={() => void excluirCulto(e)}>
                  <IconeX />
                </button>
              )}
            </span>
          </div>
          {editandoEvento === e.id && (
            <div className="mt-3 grid gap-2 rounded-xl bg-gray-50 p-3">
              <div>
                <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-titulo-${e.id}`}>Nome do culto</label>
                <input id={`ev-titulo-${e.id}`} className={campoEvento} value={formEvento.titulo}
                  onChange={(ev) => setFormEvento({ ...formEvento, titulo: ev.target.value })} />
                <label className="mt-2 flex items-center gap-2 font-medium">
                  <input type="checkbox" className="h-5 w-5" checked={formEvento.santaCeia}
                    onChange={(ev) => setFormEvento({ ...formEvento, santaCeia: ev.target.checked })} />
                  Santa Ceia neste culto
                </label>
                <div className="mt-2 max-w-xs">
                  <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-modalidade-${e.id}`}>Modalidade</label>
                  <select id={`ev-modalidade-${e.id}`} className={campoEvento} value={formEvento.modalidade}
                    onChange={(ev) => setFormEvento({ ...formEvento, modalidade: ev.target.value as ModalidadeCulto })}>
                    {MODALIDADES_CULTO.map((m) => <option key={m} value={m}>{rotuloModalidadeCulto[m]}</option>)}
                  </select>
                </div>
                <p className="mt-1 text-sm text-gray-500">Para mover por feriado, troque a data abaixo — a escala e os louvores acompanham o culto.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-data-${e.id}`}>Data</label>
                  <input id={`ev-data-${e.id}`} type="date" className={campoEvento} value={formEvento.data}
                    onChange={(ev) => setFormEvento({ ...formEvento, data: ev.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-hora-${e.id}`}>Horário</label>
                  <input id={`ev-hora-${e.id}`} type="time" className={campoEvento} value={formEvento.hora}
                    onChange={(ev) => setFormEvento({ ...formEvento, hora: ev.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-local-${e.id}`}>Local</label>
                <input id={`ev-local-${e.id}`} className={campoEvento} placeholder="Ex.: Templo principal" value={formEvento.local}
                  onChange={(ev) => setFormEvento({ ...formEvento, local: ev.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-link-${e.id}`}>Link da transmissão</label>
                <input id={`ev-link-${e.id}`} className={campoEvento} placeholder="https://…" value={formEvento.linkTransmissao}
                  onChange={(ev) => setFormEvento({ ...formEvento, linkTransmissao: ev.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700" htmlFor={`ev-obs-${e.id}`}>Observações</label>
                <textarea id={`ev-obs-${e.id}`} rows={2} className={campoEvento} placeholder="Ex.: Santa Ceia, culto de jovens…"
                  value={formEvento.observacoes} onChange={(ev) => setFormEvento({ ...formEvento, observacoes: ev.target.value })} />
              </div>
              <div className="flex gap-2">
                <button className={botao} onClick={() => void salvarEdicao(e)}>Salvar alterações</button>
                <button className={botaoSecundario} onClick={() => setEditandoEvento(null)}>Cancelar</button>
              </div>
            </div>
          )}
          <div className="mt-3 space-y-2.5">
            {e.vagas.some((v) => ehFuncaoVocal(v.funcao.nome)) && (
              <p className="text-sm text-gray-500">Instrumentos (levitas) e demais funções ficam nesta lista; **vocais são escalados dentro de cada grupo**, abaixo.</p>
            )}
            {e.vagas.filter((v) => !ehFuncaoVocal(v.funcao.nome)).map((v) => {
              const daFuncao = e.escalas.filter((x) => x.funcaoId === v.funcaoId);
              const vocalLivre = ehFuncaoVocal(v.funcao.nome);
              const completa = !vocalLivre && daFuncao.length >= (v.quantidade ?? 1);
              const candidatos = (usuariosEscala ?? []).filter((u) =>
                u.funcoes.some((f) => f.funcaoId === v.funcaoId) && !daFuncao.some((x) => x.usuarioId === u.id));
              const chave = `${e.id}:${v.funcaoId}`;
              return (
                <div key={v.funcaoId} className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-bold">
                      {v.funcao.nome}
                      {v.obrigatoria && <span className="ml-1 text-xs font-semibold text-red-600">obrigatória</span>}
                      <span className="ml-2 text-sm font-normal text-gray-500">
                        {vocalLivre
                          ? <>{daFuncao.length} escalado(s) · <span className="font-semibold text-indigo-700">sem limite</span></>
                          : <>{daFuncao.length}/{v.quantidade ?? 1}</>}
                      </span>
                      {podeEscalarEsc && !vocalLivre && (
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
                        const minha = dados?.euId === x.usuarioId;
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
                            {podeEscalarEsc && (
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
                  {podeEscalarEsc && !completa && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <select aria-label={`Pessoa para ${v.funcao.nome}`}
                        className="min-w-48 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm"
                        value={selecionado[chave] ?? ""}
                        onChange={(ev) => setSelecionado((p) => ({ ...p, [chave]: ev.target.value }))}>
                        <option value="">Escolher pessoa com {v.funcao.nome}…</option>
                        {candidatos.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                      </select>
                      <button className={botaoSecundario} onClick={() => void atribuir(e, v.funcaoId)}>
                        {vocalLivre ? (daFuncao.length ? "Adicionar outro vocal" : "Adicionar vocal") : "Atribuir"}
                      </button>
                    </div>
                  )}
                  {podeEscalarEsc && completa && <p className="mt-1.5 text-sm text-gray-500">Vaga completa.</p>}
                  {podeEscalarEsc && !completa && candidatos.length === 0 && (
                    <p className="mt-1.5 text-sm text-amber-700">Nenhuma pessoa com esta função disponível — atribua a função em Configurações → Pessoas × funções.</p>
                  )}
                </div>
              );
            })}
            {podeEscalarEsc && (
              <div className="rounded-xl border border-dashed border-gray-300 p-3">
                <div className="flex flex-wrap gap-2">
                  <select aria-label="Função para adicionar a este culto"
                    className="min-w-52 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm"
                    value={funcaoParaAdicionar[e.id] ?? ""}
                    onChange={(ev) => setFuncaoParaAdicionar((p) => ({ ...p, [e.id]: ev.target.value }))}>
                    <option value="">Adicionar função/instrumento a este culto…</option>
                    {funcoesCatalogo
                      .filter((f) => !e.vagas.some((v) => v.funcaoId === f.id))
                      .map((f) => <option key={f.id} value={f.id}>{f.area.nome} · {f.nome}</option>)}
                  </select>
                  <button className={botaoSecundario} onClick={() => void adicionarFuncaoAoCulto(e)}>Adicionar ao culto</button>
                </div>
                <p className="mt-1.5 text-xs text-gray-500">
                  Ex.: membro novo que toca violino — atribua a função **Violino** a ela em Membros e adicione a vaga aqui.
                  {funcoesCatalogo.length === 0 && " Se a função não existir, cadastre-a antes em Configurações → Ministérios e funções."}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-gray-100 pt-3">
            <h3 className="font-bold text-[#1e3a8a]">Louvores do culto por grupo</h3>

            {e.podeRepertorio ? (
              <fieldset className="mt-2">
                <legend className="text-sm font-semibold text-gray-700">Grupos de louvor neste culto (domingo: 2–3)</legend>
                <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5">
                  {(gruposTodos ?? []).map((g) => {
                    const marcado = (e.grupos ?? []).some((x) => x.grupoId === g.id);
                    return (
                      <label key={g.id} className="flex items-center gap-2">
                        <input type="checkbox" className="h-4 w-4" checked={marcado}
                          onChange={(ev) => void definirGrupos(e, g.id, ev.target.checked)} />
                        {g.nome}
                      </label>
                    );
                  })}
                  {(gruposTodos ?? []).length === 0 && (
                    <span className="text-sm text-gray-500">Nenhum grupo cadastrado — cadastre em Configurações → Grupos de louvor.</span>
                  )}
                </div>
              </fieldset>
            ) : (e.grupos?.length ?? 0) > 0 ? (
              <p className="mt-1 text-sm text-gray-600">
                <strong>Grupos:</strong> {(e.grupos ?? []).map((x) => gruposTodos.find((g) => g.id === x.grupoId)?.nome ?? "?").join(", ")}
              </p>
            ) : null}

            {(e.grupos ?? []).length === 0 && (
              <p className="mt-2 text-sm text-gray-500">
                Nenhum grupo de louvor selecionado neste culto ainda.
                {e.podeRepertorio ? " Marque acima para liberar a seleção de louvores por grupo." : ""}
              </p>
            )}

            {(e.grupos ?? []).map((evG, idxGrupo) => {
              const nomeGrupo = gruposTodos.find((g) => g.id === evG.grupoId)?.nome ?? "Grupo";
              const itens = (e.musicas ?? []).filter((i) => i.grupoId === evG.grupoId);
              const chaveSel = `${e.id}:${evG.grupoId}`;
              const disponiveis = (musicasDisp ?? []).filter((m) =>
                (!m.grupos?.length || m.grupos.some((mg) => mg.grupoId === evG.grupoId))
                && !itens.some((i) => i.musica.id === m.id));
              const vagaVocal = e.vagas.find((v) => ehFuncaoVocal(v.funcao.nome));
              const vocaisDoGrupo = vagaVocal
                ? e.escalas.filter((x) => x.funcaoId === vagaVocal.funcaoId && x.grupoId === evG.grupoId)
                : [];
              const candidatosVocal = vagaVocal
                ? usuariosEscala.filter((u) =>
                    u.funcoes.some((f) => f.funcaoId === vagaVocal.funcaoId)
                    && (u.gruposMembro ?? []).some((g) => g.grupoId === evG.grupoId)
                    && !e.escalas.some((x) => x.usuarioId === u.id && x.funcaoId === vagaVocal.funcaoId && (x.grupoId === evG.grupoId || !x.grupoId)))
                : [];
              const chaveVocal = `${e.id}:vocal:${evG.grupoId}`;
              return (
                <div key={evG.grupoId} className="mt-3 rounded-xl border border-gray-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold">
                      <span className={`${selo} mr-1 bg-indigo-100 text-indigo-800`}>{idxGrupo + 1}º</span>
                      {nomeGrupo} <span className="text-sm font-normal text-gray-500">({itens.length}/3 louvores · {vocaisDoGrupo.length} vocal(is))</span>
                    </h4>
                    {e.podeRepertorio && (e.grupos?.length ?? 0) > 1 && (
                      <span className="flex shrink-0 gap-1">
                        <button className={`${iconeBtn} p-1.5 disabled:opacity-40`} title="Subir na ordem de apresentação"
                          aria-label={`Mover ${nomeGrupo} para cima na ordem de apresentação`}
                          disabled={idxGrupo === 0} onClick={() => void moverGrupo(e, evG.grupoId, -1)}>
                          <IconeCima />
                        </button>
                        <button className={`${iconeBtn} p-1.5 disabled:opacity-40`} title="Descer na ordem de apresentação"
                          aria-label={`Mover ${nomeGrupo} para baixo na ordem de apresentação`}
                          disabled={idxGrupo === (e.grupos?.length ?? 0) - 1} onClick={() => void moverGrupo(e, evG.grupoId, 1)}>
                          <IconeBaixo />
                        </button>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    Ordem de apresentação: {idxGrupo + 1}º de {e.grupos?.length ?? 0}
                    {e.podeRepertorio && (e.grupos?.length ?? 0) > 1 ? " — use ↑ e ↓ para reordenar." : "."}
                  </p>

                  <div className="mt-3 rounded-lg bg-gray-50 p-3">
                    <h5 className="text-sm font-bold">
                      Vocais deste grupo <span className="font-semibold text-indigo-700">(sem limite)</span>
                    </h5>
                    {vocaisDoGrupo.length > 0 ? (
                      <ul className="mt-1.5 space-y-1.5">
                        {vocaisDoGrupo.map((x) => linhaEscalaSimples(x, vagaVocal?.funcao.nome ?? "Vocal"))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-sm text-gray-500">Nenhum vocal escalado neste grupo ainda.</p>
                    )}
                    {podeEscalarEsc && vagaVocal && (
                      <>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <select aria-label={`Vocal para ${nomeGrupo}`}
                            className="min-w-48 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm"
                            value={selecionado[chaveVocal] ?? ""}
                            onChange={(ev) => setSelecionado((p) => ({ ...p, [chaveVocal]: ev.target.value }))}>
                            <option value="">Escolher vocal deste grupo…</option>
                            {candidatosVocal.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                          </select>
                          <button className={botaoSecundario} onClick={() => void atribuirVocal(e, evG.grupoId)}>
                            {vocaisDoGrupo.length ? "Adicionar outro vocal" : "Adicionar vocal"}
                          </button>
                        </div>
                        {candidatosVocal.length === 0 && (
                          <p className="mt-1.5 text-sm text-amber-700">
                            Nenhum membro deste grupo com função Vocal disponível — confira membros do grupo e a função Vocal em Membros/Configurações.
                          </p>
                        )}
                      </>
                    )}
                    {podeEscalarEsc && !vagaVocal && (
                      <p className="mt-1 text-sm text-amber-700">Este culto não tem vaga de Vocal — cadastre a função Vocal no culto-modelo.</p>
                    )}
                  </div>
                  {itens.length > 0 ? (
                    <ol className="mt-2 space-y-1.5">
                      {itens.map((item, idx) => linhaRepertorio(e, item, idx, itens.length))}
                    </ol>
                  ) : (
                    <p className="mt-1 text-sm text-gray-500">Nenhum louvor deste grupo ainda.</p>
                  )}
                  {e.podeRepertorio && itens.length < 3 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <select aria-label={`Louvor para ${nomeGrupo}`}
                        className="min-w-52 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-sm"
                        value={musicaSelecionada[chaveSel] ?? ""}
                        onChange={(ev) => setMusicaSelecionada((pp) => ({ ...pp, [chaveSel]: ev.target.value }))}>
                        <option value="">Escolher louvor…</option>
                        {disponiveis.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.titulo}{m.artista ? ` — ${m.artista}` : ""}
                          </option>
                        ))}
                      </select>
                      <button className={botaoSecundario} onClick={() => void adicionarMusica(e, evG.grupoId)}>Adicionar louvor</button>
                    </div>
                  )}
                  {e.podeRepertorio && itens.length >= 3 && (
                    <p className="mt-2 text-sm text-gray-500">Limite de 3 louvores por grupo atingido.</p>
                  )}
                </div>
              );
            })}

            {e.vagas.filter((v) => ehFuncaoVocal(v.funcao.nome)).flatMap((v) => e.escalas.filter((x) => x.funcaoId === v.funcaoId && !x.grupoId)).length > 0 && (
              <div className="mt-3 rounded-xl bg-gray-50 p-3">
                <h4 className="font-bold text-gray-700">
                  Vocal sem grupo definido <span className="text-sm font-normal text-gray-500">(atribuídos antes da separação por grupo)</span>
                </h4>
                <ul className="mt-1.5 space-y-1.5">
                  {e.vagas.filter((v) => ehFuncaoVocal(v.funcao.nome)).flatMap((v) => e.escalas.filter((x) => x.funcaoId === v.funcaoId && !x.grupoId))
                    .map((x) => linhaEscalaSimples(x, "Vocal"))}
                </ul>
                <p className="mt-1 text-sm text-gray-500">Se quiser, remova daqui e adicione o vocal dentro do grupo dele acima.</p>
              </div>
            )}

            {(e.musicas ?? []).some((i) => !i.grupoId) && (
              <div className="mt-3 rounded-xl bg-gray-50 p-3">
                <h4 className="font-bold text-gray-700">
                  Sem grupo definido <span className="text-sm font-normal text-gray-500">(antes da separação por grupo)</span>
                </h4>
                <ol className="mt-2 space-y-1.5">
                  {(e.musicas ?? []).filter((i) => !i.grupoId).map((item, idx, arr) => linhaRepertorio(e, item, idx, arr.length))}
                </ol>
              </div>
            )}
          </div>
        </section>
      ))}
      </div>
      <p><button className={botaoSecundario} onClick={() => void carregar()}>Recarregar</button></p>
    </main>
  );
}
