"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { parseArquivoMusica } from "@/lib/importar-musica";
import { campo, rotulo, botao, botaoSecundario, cartao, comBase } from "@/lib/ui";

type Item = {
  id: string; titulo: string; artista: string | null; tomOriginal: string | null;
  grupos?: { grupo: { id: string; nome: string } }[];
};

export default function Musicas() {
  const [busca, setBusca] = useState("");
  const [arquivadas, setArquivadas] = useState(false);
  const [dados, setDados] = useState<{ musicas: Item[]; podeEditar: boolean; gestor?: boolean }>();
  const [erro, setErro] = useState("");
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [modo, setModo] = useState<"pular" | "atualizar">("pular");
  const [importando, setImportando] = useState(false);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [chaveInput, setChaveInput] = useState(0);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await fetchApi(`/api/musicas?busca=${encodeURIComponent(busca)}&arquivadas=${arquivadas ? 1 : 0}`);
      if (r.status === 401) return void (window.location.href = comBase("/login"));
      if (r.ok) setDados(await r.json());
      else setErro("Não foi possível carregar. Atualize a página.");
    }, 300);
    return () => clearTimeout(t);
  }, [busca, arquivadas, recarregar]);

  async function importarArquivos() {
    setImportMsg(null);
    setImportando(true);
    try {
      const candidatas: ReturnType<typeof parseArquivoMusica> = [];
      let ignorados = 0;
      for (const f of arquivos) {
        if (f.size > 10 * 1024 * 1024) { ignorados++; continue; }
        const lidas = parseArquivoMusica(f.name, await f.text());
        if (!lidas.length) ignorados++;
        candidatas.push(...lidas);
      }
      if (!candidatas.length) {
        setImportMsg({ ok: false, texto: "Nenhum louvor encontrado nos arquivos selecionados. Use a exportação em lote do HolyLyrics (JSON ou TXT)." });
        return;
      }
      let criadas = 0, atualizadas = 0, puladas = 0, totalErros = 0;
      const erros: { titulo: string; erro: string }[] = [];
      for (let i = 0; i < candidatas.length; i += 200) {
        const r = await postJson("/api/musicas/importar", { modo, musicas: candidatas.slice(i, i + 200) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          setImportMsg({ ok: false, texto: Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível importar." });
          return;
        }
        criadas += j.criadas ?? 0; atualizadas += j.atualizadas ?? 0; puladas += j.puladas ?? 0;
        totalErros += j.totalErros ?? j.erros?.length ?? 0;
        erros.push(...(j.erros ?? []));
      }
      setImportMsg({
        ok: true,
        texto: `Importação concluída: ${criadas} criada(s), ${atualizadas} atualizada(s), ${puladas} pulada(s) (duplicadas).`
          + (totalErros ? ` ${totalErros} com erro${totalErros > 1 ? " (primeira" : " — primeira"}: ${erros[0]?.titulo} (${erros[0]?.erro})${totalErros > 1 ? ")" : ""}.` : "")
          + (ignorados ? ` ${ignorados} arquivo(s) ignorado(s).` : ""),
      });
      setArquivos([]);
      setChaveInput((k) => k + 1);
      setRecarregar((n) => n + 1);
    } catch {
      setImportMsg({ ok: false, texto: "Não foi possível importar os arquivos." });
    } finally {
      setImportando(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Louvores</h1>
        <div className="flex gap-2">
          <a href={comBase("/mais-usadas")} className={`${botaoSecundario} inline-block`}>Mais utilizadas</a>
          {dados?.podeEditar && (
            <a href={comBase("/musicas/nova")} className={`${botao} inline-block`}>Novo louvor</a>
          )}
        </div>
      </div>
      {dados?.gestor && (
        <section className={`${cartao} space-y-3`}>
          <h2 className="text-base font-bold text-indigo-900">Importar louvores (HolyLyrics)</h2>
          <p className="text-sm text-gray-500">Área do administrador. O pastor e o líder de louvor criam e editam louvores um a um.</p>
          <p className="text-sm text-gray-600">
            Exporte em lote no HolyLyrics (JSON ou TXT) e selecione os arquivos aqui.
            Duplicadas = mesmo título+artista já cadastrado.
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-52 flex-1">
              <label className={rotulo} htmlFor="importar-arquivos">Arquivos (.json / .txt)</label>
              <input
                id="importar-arquivos" key={chaveInput} type="file" multiple
                accept=".json,.txt,application/json,text/plain"
                className="w-full py-2"
                onChange={(e) => setArquivos(Array.from(e.target.files ?? []))}
              />
            </div>
            <div>
              <label className={rotulo} htmlFor="importar-modo">Duplicadas</label>
              <select id="importar-modo" className={campo} value={modo}
                onChange={(e) => setModo(e.target.value as "pular" | "atualizar")}>
                <option value="pular">Pular (manter a cadastrada)</option>
                <option value="atualizar">Atualizar (sobrescrever campos preenchidos)</option>
              </select>
            </div>
            <button className={botao} disabled={importando || arquivos.length === 0} onClick={() => void importarArquivos()}>
              {importando ? "Importando…" : "Importar"}
            </button>
          </div>
          {arquivos.length > 0 && (
            <p className="text-sm text-gray-600">{arquivos.length} arquivo(s): {arquivos.map((f) => f.name).join(", ")}</p>
          )}
          {importMsg && (
            <p role={importMsg.ok ? "status" : "alert"} className={importMsg.ok
              ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"
              : "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"}>
              {importMsg.texto}
            </p>
          )}
        </section>
      )}
      <div>
        <label className={rotulo} htmlFor="busca-musica">Buscar</label>
        <input id="busca-musica" className={campo} placeholder="Título, artista ou etiqueta"
          value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" className="h-5 w-5" checked={arquivadas}
          onChange={(e) => setArquivadas(e.target.checked)} />
        Ver arquivadas
      </label>
      {erro && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800">{erro}</p>}
      {!dados && !erro && <p className="text-sm text-gray-600">Carregando louvores…</p>}
      {dados && dados.musicas.length === 0 && !erro && (
        <p className={cartao}>
          {busca || arquivadas ? "Nenhum louvor encontrado." : "Nenhum louvor cadastrado ainda."}
        </p>
      )}
      {dados && dados.musicas.length > 0 && (
        <p className="text-sm text-gray-600">
          {dados.musicas.length} louvor(es){busca ? " encontrada(s)" : ""} — toque para abrir.
        </p>
      )}
      <ul className="space-y-2">
        {dados?.musicas.map((m) => (
          <li key={m.id}>
            <a href={comBase(`/musicas/${m.id}${dados.podeEditar ? "?editar=1" : ""}`)}
              className={`${cartao} flex items-center justify-between gap-3 transition hover:border-indigo-300 hover:shadow-md`}>
              <span>
                <strong className="block">{m.titulo}</strong>
                {m.artista && <span className="block text-sm text-gray-600">{m.artista}</span>}
                {m.grupos && m.grupos.length > 0 && (
                  <span className="block text-sm font-medium text-violet-700">
                    {m.grupos.map((g) => g.grupo.nome).join(", ")}
                  </span>
                )}
              </span>
              {m.tomOriginal && (
                <span className="shrink-0 rounded-full bg-indigo-100 px-3 py-1 text-sm font-bold text-indigo-800">{m.tomOriginal}</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
