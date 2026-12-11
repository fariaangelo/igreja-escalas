"use client";
import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api-client";
import { campo, rotulo, cartao, selo, comBase } from "@/lib/ui";

type Musica = {
  id: string; titulo: string; artista: string | null; tomOriginal: string | null; bpm: number | null;
  grupos: { id: string; nome: string }[];
  usos: number; ultimoUso: string | null;
};

const fmtData = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "nunca usada num culto";

export default function MaisUsadas() {
  const [limite, setLimite] = useState(20);
  const [musicas, setMusicas] = useState<Musica[]>();
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetchApi(`/api/musicas/mais-usadas?limite=${limite}`).then(async (r) => {
      if (r.status === 401) return void (window.location.href = comBase("/login"));
      const j = await r.json().catch(() => ({}));
      if (r.ok) setMusicas(j.musicas ?? []);
      else setErro(j.erro ?? "Não foi possível carregar.");
    });
  }, [limite]);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a8a]">Louvores mais utilizados</h1>
          <p className="mt-1 text-gray-600">Ranking das músicas conforme os cultos em que foram atribuídas (tela Escalas).</p>
        </div>
        <div>
          <label className={rotulo} htmlFor="mu-limite">Mostrar</label>
          <select id="mu-limite" className={campo} value={limite} onChange={(e) => setLimite(Number(e.target.value))}>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>

      {erro && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800">{erro}</p>}
      {musicas && musicas.length === 0 && (
        <p className={cartao}>
          Nenhum louvor atribuído a culto ainda. Monte o repertório em <strong>Escalas</strong> (seção “Louvores do culto”)
          e o ranking aparece aqui.
        </p>
      )}

      <ol className="space-y-2">
        {musicas?.map((m, i) => (
          <li key={m.id}>
            <a href={comBase(`/musicas/${m.id}`)}
              className={`${cartao} flex items-center gap-3 transition hover:border-indigo-300 hover:shadow-md`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-base font-bold text-indigo-800">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate">{m.titulo}</strong>
                <span className="block truncate text-sm text-gray-600">
                  {m.artista ? `${m.artista} · ` : ""}último uso {fmtData(m.ultimoUso)}
                </span>
                {m.grupos.length > 0 && (
                  <span className="mt-0.5 flex flex-wrap gap-1">
                    {m.grupos.map((g) => (
                      <span key={g.id} className={`${selo} bg-violet-100 text-violet-800`}>{g.nome}</span>
                    ))}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className={`${selo} bg-emerald-100 text-emerald-800`}>{m.usos} culto(s)</span>
                {m.tomOriginal && <span className="text-sm text-gray-500">Tom {m.tomOriginal}</span>}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </main>
  );
}
