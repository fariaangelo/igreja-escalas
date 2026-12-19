"use client";
import { use, useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { campo, rotulo, botao, botaoSecundario, selo, comBase } from "@/lib/ui";
import type { ResultadoCifra } from "@/lib/buscar-cifra";
import { normalizarNome } from "@/lib/normalizar-nome";

const CAMPOS = [
  ["titulo", "Título"], ["artista", "Artista"], ["tomOriginal", "Tom"], ["bpm", "BPM"],
  ["tags", "Etiquetas (separe por vírgula)"], ["linkYoutube", "Link do YouTube"], ["linkSpotify", "Link do Spotify"],
  ["cifra", "Cifra"], ["letra", "Letra"], ["observacoes", "Observações"],
] as const;
type Form = Record<string, string>;
type GrupoRef = { id: string; nome: string };

// Serve para criar (/musicas/nova), ver e editar.
// A tela de leitura é pensada para ensaio: título, atalhos (tom/BPM/links) e a
// LETRA grande primeiro; cifra em aba. Os demais campos só aparecem ao editar.
export default function Musica({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const nova = id === "nova";
  const [f, setF] = useState<Form>({});
  const [ativa, setAtiva] = useState(true);
  const [editar, setEditar] = useState(nova);
  const [podeEditar, setPodeEditar] = useState(false);
  const [carregado, setCarregado] = useState(nova);
  const [msg, setMsg] = useState("");
  const [original, setOriginal] = useState<{ f: Form; ativa: boolean }>({ f: {}, ativa: true });
  const [aba, setAba] = useState<"letra" | "cifra">("letra");
  const [fonte, setFonte] = useState(19);
  const [gestor, setGestor] = useState(false);
  const [todosGrupos, setTodosGrupos] = useState<GrupoRef[]>([]);
  const [gruposMusica, setGruposMusica] = useState<GrupoRef[]>([]);
  const [gruposSelecionados, setGruposSelecionados] = useState<string[]>([]);
  const [buscaModo, setBuscaModo] = useState<"letra" | "cifra" | "colar">("letra");
  const [textoColado, setTextoColado] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [candidato, setCandidato] = useState<ResultadoCifra | null>(null);
  const [buscandoSpotify, setBuscandoSpotify] = useState(false);
  const [spotifyCand, setSpotifyCand] = useState<{
    titulo: string; artista: string; album?: string; url: string; fonte?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const salva = Number(localStorage.getItem("musica-fonte"));
      if (salva >= 15 && salva <= 28) setFonte(salva);
    } catch { /* sem localStorage: usa o padrão */ }
  }, []);

  useEffect(() => {
    if (nova) return;
    fetchApi(`/api/musicas/${id}`).then(async (r) => {
      if (r.status === 401) return void (window.location.href = comBase("/login"));
      const j = await r.json();
      if (!r.ok) return setMsg(j.erro);
      const carregada = Object.fromEntries(CAMPOS.map(([k]) => [k, String(j.musica[k] ?? "")]));
      setF(carregada);
      setAtiva(j.musica.ativa);
      setOriginal({ f: carregada, ativa: j.musica.ativa });
      setPodeEditar(j.podeEditar);
      setGestor(j.podeGerirGrupos ?? false);
      setTodosGrupos(j.todosGrupos ?? []);
      setGruposMusica(j.musica.grupos ?? []);
      setGruposSelecionados((j.musica.grupos ?? []).map((g: GrupoRef) => g.id));
      // Sempre abre em leitura (ensaio) por padrão; quem pode editar usa o link "Editar".
      setEditar(false);
      setCarregado(true);
    });
  }, [id, nova]);

  // Na criação, busca perfil/grupos para o gestor já atribuir o louvor a grupos.
  useEffect(() => {
    if (!nova) return;
    fetchApi("/api/config").then(async (r) => {
      if (!r.ok) return;
      const j = await r.json();
      setGestor(j.perfil?.podeGerirMusica ?? j.perfil?.gestor ?? false);
      setTodosGrupos((j.grupos ?? []).map((g: GrupoRef) => ({ id: g.id, nome: g.nome })));
    }).catch(() => {});
  }, [nova]);

  function ajustarFonte(delta: number) {
    setFonte((fonteAtual) => {
      const novaFonte = Math.min(28, Math.max(15, fonteAtual + delta));
      try { localStorage.setItem("musica-fonte", String(novaFonte)); } catch { /* ignora */ }
      return novaFonte;
    });
  }

  function cancelarEdicao() {
    if (nova) { window.location.href = comBase("/musicas"); return; }
    setF(original.f);
    setAtiva(original.ativa);
    setMsg("");
    setEditar(false);
  }

  async function salvar(novaAtiva = ativa) {
    setMsg("");
    const corpo = {
      ...Object.fromEntries(CAMPOS.map(([k]) => [k, f[k] ?? ""])), ativa: novaAtiva,
      ...(gestor ? { grupoIds: gruposSelecionados } : {}),
    };
    const r = await fetchApi(nova ? "/api/musicas" : `/api/musicas/${id}`, {
      method: nova ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    const j = await r.json();
    if (!r.ok) return setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro);
    if (nova) window.location.href = comBase(`/musicas/${j.id}`);
    else {
      setAtiva(novaAtiva);
      // O servidor pode ter completado links do YouTube/Spotify na hora do salvamento.
      const fFinal = {
        ...f,
        linkYoutube: typeof j.linkYoutube === "string" && j.linkYoutube ? j.linkYoutube : (f.linkYoutube ?? ""),
        linkSpotify: typeof j.linkSpotify === "string" && j.linkSpotify ? j.linkSpotify : (f.linkSpotify ?? ""),
      };
      setF(fFinal);
      if (gestor) setGruposMusica(todosGrupos.filter((g) => gruposSelecionados.includes(g.id)));
      setOriginal({ f: fFinal, ativa: novaAtiva });
      setEditar(false);
      setMsg(
        j.linksAutomaticos?.length
          ? `Louvor salvo. Link do ${j.linksAutomaticos.join(" e do ")} preenchido automaticamente — confira antes de usar.`
          : "Louvor salvo.",
      );
    }
  }

  async function executarBusca() {
    setBuscando(true);
    setCandidato(null);
    try {
      const corpo = buscaModo === "letra"
        ? { modo: "letra" as const, titulo: f.titulo ?? "", artista: f.artista ?? "" }
        : buscaModo === "cifra"
        ? { modo: "cifra" as const, titulo: f.titulo ?? "", artista: f.artista ?? "" }
        : { modo: "colar" as const, texto: textoColado };
      const r = await postJson("/api/musicas/buscar-cifra", corpo);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível buscar.");
        return;
      }
      setCandidato(j.resultado as ResultadoCifra);
      setMsg("");
    } finally { setBuscando(false); }
  }

  async function buscarSpotify() {
    setBuscandoSpotify(true);
    setSpotifyCand(null);
    try {
      const r = await postJson("/api/musicas/buscar-spotify", {
        titulo: f.titulo ?? "", artista: f.artista ?? "",
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível buscar no Spotify.");
        return;
      }
      setSpotifyCand(j.resultado);
      setMsg("");
    } finally { setBuscandoSpotify(false); }
  }

  function aplicarSpotify() {
    if (!spotifyCand) return;
    setF((prev) => ({
      ...prev,
      linkSpotify: spotifyCand.url,
      artista: prev.artista?.trim() ? prev.artista : normalizarNome(spotifyCand.artista || prev.artista || ""),
    }));
    setSpotifyCand(null);
    setMsg("Link do Spotify preenchido — revise e clique em Salvar louvor.");
  }

  function aplicarCandidato() {
    if (!candidato) return;
    setF((prev) => ({
      ...prev,
      titulo: prev.titulo?.trim() ? prev.titulo : normalizarNome(candidato.titulo),
      artista: prev.artista?.trim() ? prev.artista : (candidato.artista ? normalizarNome(candidato.artista) : (prev.artista ?? "")),
      tomOriginal: prev.tomOriginal?.trim() ? prev.tomOriginal : (candidato.tomOriginal ?? prev.tomOriginal ?? ""),
      letra: candidato.letra?.trim() ? candidato.letra : prev.letra,
      cifra: candidato.cifra?.trim() ? candidato.cifra : prev.cifra,
      observacoes: candidato.fonteUrl && !(prev.observacoes ?? "").includes(candidato.fonteUrl)
        ? [prev.observacoes, `Fonte: ${candidato.fonte ?? "internet"} ${candidato.fonteUrl}`].filter(Boolean).join("\n")
        : prev.observacoes,
    }));
    setCandidato(null);
    setMsg("Dados importados para os campos — revise e clique em Salvar louvor.");
  }

  const salvou = msg.startsWith("Louvor salvo");
  const tags = (f.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const campoTexto = (chave: string, rotuloCampo: string, area = false, rows = 10, mono = false) => (
    <label className={`${rotulo} space-y-1`}>
      {rotuloCampo}
      {area ? (
        <textarea rows={rows} className={`${campo} ${mono ? "font-mono whitespace-pre" : ""}`}
          value={f[chave] ?? ""} onChange={(e) => setF({ ...f, [chave]: e.target.value })} />
      ) : (
        <input className={campo} inputMode={chave === "bpm" ? "numeric" : undefined}
          placeholder={chave === "bpm" ? "Ex.: 72" : chave === "tomOriginal" ? "Ex.: G" : undefined}
          value={f[chave] ?? ""} onChange={(e) => setF({ ...f, [chave]: e.target.value })} />
      )}
    </label>
  );
  const abaBtn = (valor: "letra" | "cifra", texto: string) => (
    <button
      type="button" role="tab" aria-selected={aba === valor}
      className={`min-h-11 w-full rounded-md px-4 py-2 font-semibold sm:min-h-0 sm:w-auto sm:py-1.5 ${aba === valor ? "bg-indigo-700 text-white" : "text-gray-700"}`}
      onClick={() => setAba(valor)}>
      {texto}
    </button>
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold sm:text-2xl">{nova ? "Novo louvor" : (f.titulo || "Louvor")}</h1>
          {!editar && f.artista && <p className="mt-0.5 text-base text-gray-600">{f.artista}</p>}
        </div>
        {carregado && podeEditar && !editar && (
          <button type="button"
            className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold text-indigo-700 underline underline-offset-2 transition hover:text-indigo-900"
            onClick={() => { setMsg(""); setEditar(true); }}>Editar</button>
        )}
      </div>

      {msg && (
        <p role="status" className={salvou
          ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"
          : "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"}>{msg}</p>
      )}

      {carregado && !editar && (
        <>
          {/* Atalhos do louvor (tom, andamento, etiquetas, links) */}
          {(f.tomOriginal || f.bpm || tags.length > 0 || !ativa) && (
            <div className="flex flex-wrap gap-1.5">
              {f.tomOriginal && <span className={`${selo} bg-indigo-100 text-indigo-800`}>Tom {f.tomOriginal}</span>}
              {f.bpm && <span className={`${selo} bg-gray-200 text-gray-700`}>{f.bpm} BPM</span>}
              {tags.map((t) => <span key={t} className={`${selo} bg-emerald-100 text-emerald-800`}>{t}</span>)}
              {!ativa && <span className={`${selo} bg-red-100 text-red-800`}>Arquivada</span>}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {gruposMusica.length > 0
              ? gruposMusica.map((g) => (
                  <span key={g.id} className={`${selo} bg-violet-100 text-violet-800`}>Grupo: {g.nome}</span>
                ))
              : <span className={`${selo} bg-gray-100 text-gray-600`}>Todos os grupos</span>}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {f.cifra && (
              <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-gray-300 bg-gray-50 p-1 sm:inline-flex sm:w-auto" role="tablist" aria-label="Selecionar louvor ou cifra">
                {abaBtn("letra", "Louvor")}
                {abaBtn("cifra", "Cifra")}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1" aria-label="Tamanho da letra">
                <button className={botaoSecundario} onClick={() => ajustarFonte(-2)} aria-label="Diminuir a fonte">A−</button>
                <button className={botaoSecundario} onClick={() => ajustarFonte(2)} aria-label="Aumentar a fonte">A+</button>
              </div>
              {f.linkYoutube && (
                <a className={`${botaoSecundario} inline-block`} href={f.linkYoutube} target="_blank" rel="noreferrer">Abrir no YouTube</a>
              )}
              {f.linkSpotify && (
                <a className={`${botaoSecundario} inline-block`} href={f.linkSpotify} target="_blank" rel="noreferrer">Abrir no Spotify</a>
              )}
            </div>
          </div>

          {/* Letra (ou cifra) — conteúdo principal do ensaio */}
          {aba === "letra" || !f.cifra ? (
            f.letra?.trim() ? (
              <div className="whitespace-pre-wrap break-words rounded-2xl bg-gray-50 p-4 leading-relaxed text-gray-900 sm:p-5"
                style={{ fontSize: fonte }}>
                {f.letra}
              </div>
            ) : (
              <p className="rounded-2xl bg-gray-50 p-4 text-gray-600">
                Este louvor ainda não tem letra cadastrada.
                {podeEditar ? " Use Editar (acima) para colar a letra." : ""}
              </p>
            )
          ) : (
            <div className="overflow-x-auto whitespace-pre rounded-2xl bg-gray-50 p-4 font-mono text-base leading-relaxed text-gray-900 sm:p-5">
              {f.cifra}
            </div>
          )}

          {f.observacoes && (
            <p className="border-t border-gray-100 pt-3 text-base whitespace-pre-wrap text-gray-600">{f.observacoes}</p>
          )}
        </>
      )}

      {carregado && editar && (
        <>
          {campoTexto("titulo", "Título")}
          <div className="grid gap-3 sm:grid-cols-2">
            {campoTexto("tomOriginal", "Tom original")}
            {campoTexto("bpm", "BPM (andamento)")}
          </div>
          <details className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
            <summary className="cursor-pointer font-semibold text-indigo-900">Buscar letra ou cifra</summary>
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Como buscar a letra/cifra">
                {([
                  ["letra", "Pela letra (título/artista)"],
                  ["cifra", "Cifra automática"],
                  ["colar", "Colar cifra copiada"],
                ] as const).map(([valor, textoBtn]) => (
                  <button key={valor} type="button" role="tab" aria-selected={buscaModo === valor}
                    onClick={() => setBuscaModo(valor)}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${buscaModo === valor ? "bg-indigo-700 text-white" : "bg-white text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"}`}>
                    {textoBtn}
                  </button>
                ))}
              </div>

              {buscaModo === "letra" && (
                <p className="text-sm text-gray-600">
                  Usa o <strong>Título</strong> e o <strong>Artista</strong> preenchidos acima para encontrar a letra
                  num serviço público de letras (não traz cifra nem tom — use a cifra automática ou cole a cifra).
                </p>
              )}
              {buscaModo === "cifra" && (
                <p className="text-sm text-gray-600">
                  Usa o <strong>Título</strong> e o <strong>Artista</strong> preenchidos acima para buscar a cifra
                  (acordes + letra) no Cifras.com.br. O campo <strong>Cifra</strong> é preenchido sem apagar a letra atual.
                </p>
              )}
              {buscaModo === "colar" && (
                <div>
                  <label className={rotulo} htmlFor="busca-colar">Texto da cifra copiado</label>
                  <textarea id="busca-colar" rows={6} className={campo} placeholder={"Cole aqui a cifra copiada (acordes + letra)…\nD  G\nLinha da letra..."}
                    value={textoColado} onChange={(e) => setTextoColado(e.target.value)} />
                </div>
              )}

              <button className={botaoSecundario} disabled={buscando} onClick={() => void executarBusca()}>
                {buscando
                  ? "Buscando…"
                  : buscaModo === "letra" ? "Buscar letra" : buscaModo === "cifra" ? "Buscar cifra" : "Separar letra e cifra"}
              </button>

              {candidato && (
                <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3">
                  <p className="text-sm font-semibold text-gray-700">
                    Encontrado{candidato.fonte ? ` · ${candidato.fonte}` : ""}
                    {candidato.titulo ? ` — ${candidato.titulo}` : ""}
                    {candidato.tomOriginal ? ` · Tom ${candidato.tomOriginal}` : ""}
                  </p>
                  {candidato.letra && (
                    <p className="whitespace-pre-wrap text-sm text-gray-700">
                      <strong>Letra:</strong> {candidato.letra.split("\n").slice(0, 3).join(" / ")}{candidato.letra.includes("\n") ? "…" : ""}
                    </p>
                  )}
                  {candidato.cifra && (
                    <p className="whitespace-pre-wrap font-mono text-sm text-gray-700">
                      <strong>Cifra:</strong> {candidato.cifra.split("\n").slice(0, 3).join(" / ")}{candidato.cifra.includes("\n") ? "…" : ""}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button className={botao} onClick={aplicarCandidato}>Aplicar no louvor</button>
                    <button className={botaoSecundario} onClick={() => setCandidato(null)}>Descartar</button>
                  </div>
                </div>
              )}
            </div>
          </details>
          {campoTexto("letra", "Letra", true, 16)}
          {campoTexto("cifra", "Cifra", true, 10, true)}
          <div className="grid gap-3 sm:grid-cols-2">
            {campoTexto("linkYoutube", "Link do YouTube")}
            <div>
              <label className={rotulo} htmlFor="campo-linkSpotify">Link do Spotify</label>
              <div className="flex gap-2">
                <input id="campo-linkSpotify" className={campo} value={f.linkSpotify ?? ""}
                  onChange={(e) => setF({ ...f, linkSpotify: e.target.value })} />
                <button type="button" className={botaoSecundario} disabled={buscandoSpotify}
                  onClick={() => void buscarSpotify()}>
                  {buscandoSpotify ? "Buscando…" : "Buscar"}
                </button>
              </div>
              {spotifyCand && (
                <div className="mt-2 space-y-1.5 rounded-xl border border-gray-200 bg-white p-3">
                  <p className="text-sm font-semibold text-gray-700">
                    Encontrado no Spotify — {spotifyCand.titulo}{spotifyCand.artista ? ` · ${spotifyCand.artista}` : ""}{spotifyCand.album ? ` · ${spotifyCand.album}` : ""}
                  </p>
                  <a className="inline-block text-sm font-semibold text-indigo-700 underline" href={spotifyCand.url} target="_blank" rel="noreferrer">Ouvir no Spotify</a>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={botao} onClick={aplicarSpotify}>Usar este link</button>
                    <button type="button" className={botaoSecundario} onClick={() => setSpotifyCand(null)}>Descartar</button>
                  </div>
                </div>
              )}
            </div>
          </div>
          {gestor ? (
            <fieldset>
              <legend className="font-semibold">Grupos de louvor que veem este louvor</legend>
              <p className="text-sm text-gray-600">Nenhum marcado = todos os membros veem. Marcando grupos, só quem é membro deles enxerga este louvor.</p>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
                {todosGrupos.map((g) => (
                  <label key={g.id} className="flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" checked={gruposSelecionados.includes(g.id)}
                      onChange={(e) => setGruposSelecionados((ids) =>
                        e.target.checked ? [...ids, g.id] : ids.filter((id) => id !== g.id))} />
                    {g.nome}
                  </label>
                ))}
                {todosGrupos.length === 0 && <span className="text-sm text-gray-500">Nenhum grupo cadastrado.</span>}
              </div>
            </fieldset>
          ) : gruposMusica.length > 0 ? (
            <p className="text-sm text-gray-600">
              Grupos deste louvor: <strong>{gruposMusica.map((g) => g.nome).join(", ")}</strong>
              {" "}(a atribuição é feita somente pelo administrador, pastor ou líder de louvor)
            </p>
          ) : null}
          <details className="rounded-xl border border-gray-200 p-3">
            <summary className="cursor-pointer font-semibold text-gray-700">Mais opções (artista, etiquetas, observações)</summary>
            <div className="mt-3 space-y-3">
              {campoTexto("artista", "Artista")}
              {campoTexto("tags", "Etiquetas (separe por vírgula)")}
              {campoTexto("observacoes", "Observações", true, 3)}
            </div>
          </details>
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={() => void salvar()} className={`${botao} py-3 text-base`}>Salvar louvor</button>
            <button onClick={cancelarEdicao} className={botaoSecundario}>Cancelar</button>
            {!nova && (
              <button onClick={() => void salvar(!ativa)} className={`${botaoSecundario} ${ativa ? "text-red-700" : ""}`}>
                {ativa ? "Arquivar louvor" : "Reativar louvor"}
              </button>
            )}
          </div>
        </>
      )}
    </main>
  );
}
