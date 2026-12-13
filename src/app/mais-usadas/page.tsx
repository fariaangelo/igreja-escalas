"use client";
import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api-client";
import { campo, rotulo, cartao, comBase } from "@/lib/ui";

type Musica = {
  id: string; titulo: string; artista: string | null; tomOriginal: string | null; bpm: number | null;
  grupos: { id: string; nome: string }[];
  usos: number; ultimoUso: string | null;
};

const fmtData = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "nunca usada";

// Tela de consulta: ranking em tabela, sem edição (a edição fica em Louvores).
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
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-indigo-900">Louvores mais utilizados</h1>
          <p className="mt-1 text-sm text-gray-600">
            Ranking dos louvores conforme os cultos em que foram atribuídos (tela Escalas). Somente consulta.
          </p>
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
      {!musicas && !erro && <p className="text-sm text-gray-600">Carregando ranking…</p>}
      {musicas && musicas.length === 0 && (
        <p className={cartao}>
          Nenhum louvor atribuído a culto ainda. Monte o repertório em <strong>Escalas</strong> (seção “Louvores do culto”)
          e o ranking aparece aqui.
        </p>
      )}

      {musicas && musicas.length > 0 && (
        <div className={`${cartao} overflow-x-auto p-0`}>
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-3 py-2 text-right">#</th>
                <th className="px-3 py-2">Louvor</th>
                <th className="px-3 py-2">Artista</th>
                <th className="px-3 py-2">Tom</th>
                <th className="px-3 py-2">Grupos</th>
                <th className="px-3 py-2 text-right">Cultos</th>
                <th className="px-3 py-2">Último uso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {musicas.map((m, i) => (
                <tr key={m.id} className="align-top transition hover:bg-gray-50">
                  <td className="px-3 py-2 text-right font-bold text-indigo-800">{i + 1}</td>
                  <td className="px-3 py-2 font-semibold text-gray-900">{m.titulo}</td>
                  <td className="px-3 py-2 text-gray-600">{m.artista ?? "—"}</td>
                  <td className="px-3 py-2 text-gray-600">{m.tomOriginal ?? "—"}</td>
                  <td className="px-3 py-2 text-violet-700">{m.grupos.length > 0 ? m.grupos.map((g) => g.nome).join(", ") : "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      {m.usos}
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-gray-600">{fmtData(m.ultimoUso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
