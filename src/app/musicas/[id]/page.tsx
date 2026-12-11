"use client";
import { use, useEffect, useState } from "react";
import { fetchApi } from "@/lib/api-client";
import { campo, rotulo, botao, botaoSecundario, selo, comBase } from "@/lib/ui";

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
      setEditar(false); // abre em leitura (ensaio), mesmo para quem pode editar
      setCarregado(true);
    });
  }, [id, nova]);

  // Na criação, busca perfil/grupos para o gestor já atribuir a música a grupos.
  useEffect(() => {
    if (!nova) return;
    fetchApi("/api/config").then(async (r) => {
      if (!r.ok) return;
      const j = await r.json();
      setGestor(j.perfil?.gestor ?? false);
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
      if (gestor) setGruposMusica(todosGrupos.filter((g) => gruposSelecionados.includes(g.id)));
      setOriginal({ f, ativa: novaAtiva });
      setEditar(false);
      setMsg("Música salva.");
    }
  }

  const salvou = msg.startsWith("Música salva");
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
      className={`rounded-md px-4 py-1.5 font-semibold ${aba === valor ? "bg-indigo-700 text-white" : "text-gray-700"}`}
      onClick={() => setAba(valor)} aria-pressed={aba === valor}>
      {texto}
    </button>
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{nova ? "Nova música" : (f.titulo || "Música")}</h1>
          {!editar && f.artista && <p className="mt-0.5 text-lg text-gray-600">{f.artista}</p>}
        </div>
        {carregado && podeEditar && !editar && (
          <button className={botaoSecundario} onClick={() => { setMsg(""); setEditar(true); }}>Editar</button>
        )}
      </div>

      {msg && (
        <p role="status" className={salvou
          ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"
          : "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"}>{msg}</p>
      )}

      {carregado && !editar && (
        <>
          {/* Atalhos da música (tom, andamento, etiquetas, links) */}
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
          <div className="flex flex-wrap items-center gap-2">
            {f.cifra && (
              <div className="inline-flex rounded-lg border border-gray-300 bg-gray-50 p-1" role="tablist" aria-label="Letra ou cifra">
                {abaBtn("letra", "Letra")}
                {abaBtn("cifra", "Cifra")}
              </div>
            )}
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

          {/* Letra (ou cifra) — conteúdo principal do ensaio */}
          {aba === "letra" || !f.cifra ? (
            f.letra?.trim() ? (
              <div className="whitespace-pre-wrap break-words rounded-2xl bg-gray-50 p-4 leading-relaxed text-gray-900 sm:p-5"
                style={{ fontSize: fonte }}>
                {f.letra}
              </div>
            ) : (
              <p className="rounded-2xl bg-gray-50 p-4 text-gray-600">
                Esta música ainda não tem letra cadastrada.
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
          {campoTexto("letra", "Letra", true, 16)}
          {campoTexto("cifra", "Cifra", true, 10, true)}
          <div className="grid gap-3 sm:grid-cols-2">
            {campoTexto("linkYoutube", "Link do YouTube")}
            {campoTexto("linkSpotify", "Link do Spotify")}
          </div>
          {gestor ? (
            <fieldset>
              <legend className="font-semibold">Grupos de louvor que veem esta música</legend>
              <p className="text-sm text-gray-600">Nenhum marcado = todos os membros veem. Marcando grupos, só quem é membro deles enxerga esta música.</p>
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
              Grupos desta música: <strong>{gruposMusica.map((g) => g.nome).join(", ")}</strong>
              {" "}(a atribuição é feita somente pelo administrador/pastor)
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
            <button onClick={() => void salvar()} className={`${botao} py-3 text-lg`}>Salvar música</button>
            <button onClick={cancelarEdicao} className={botaoSecundario}>Cancelar</button>
            {!nova && (
              <button onClick={() => void salvar(!ativa)} className={`${botaoSecundario} ${ativa ? "text-red-700" : ""}`}>
                {ativa ? "Arquivar música" : "Reativar música"}
              </button>
            )}
          </div>
        </>
      )}
    </main>
  );
}
