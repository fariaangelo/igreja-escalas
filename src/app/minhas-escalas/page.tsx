"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { botaoSecundario, cartao, selo, comBase } from "@/lib/ui";
import { rotuloModalidadeCulto, classeModalidadeCulto, type ModalidadeCulto } from "@/lib/modalidade";
import AvisoConfirmacao, { type PendenciaConfirmacao } from "../AvisoConfirmacao";

type MinhaEscala = {
  id: string; status: string; motivo?: string | null; grupoId?: string | null;
  funcao: { nome: string };
  grupo?: { nome: string } | null;
};
type Repertorio = {
  id: string; ordem: number; tomUsado?: string | null; grupoId?: string | null;
  musica: { id: string; titulo: string; artista: string | null; tomOriginal: string | null };
};
type Evento = {
  id: string; titulo: string; dataHora: string; modalidade?: ModalidadeCulto; santaCeia?: boolean;
  escalas: MinhaEscala[];
  musicas: Repertorio[];
  grupos: { ordem?: number; grupo: { id: string; nome: string } }[];
};

const quando = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});
const STATUS: Record<string, { texto: string; classe: string }> = {
  PENDENTE: { texto: "Pendente", classe: "bg-amber-100 text-amber-800" },
  CONFIRMADO: { texto: "Confirmado", classe: "bg-emerald-100 text-emerald-800" },
  RECUSADO: { texto: "Recusado", classe: "bg-red-100 text-red-800" },
};

export default function MinhasEscalas() {
  const [eventos, setEventos] = useState<Evento[]>();
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState(false);

  async function carregar() {
    const r = await fetchApi("/api/minhas-escalas");
    if (r.status === 401) return void (window.location.href = "/login");
    const j = await r.json().catch(() => ({}));
    if (r.ok) setEventos(j.eventos ?? []);
    else { setErro(true); setMsg(j.erro ?? "Não foi possível carregar suas escalas."); }
  }
  useEffect(() => { carregar(); }, []);

  async function responder(escalaId: string, status: "CONFIRMADO" | "RECUSADO") {
    let motivo: string | undefined;
    if (status === "RECUSADO") {
      const m = window.prompt("Motivo da recusa (opcional):");
      if (m === null) return;
      motivo = m || undefined;
    }
    const r = await postJson("/api/escalas", { acao: "responder", escalaId, status, motivo });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErro(true); setMsg(j.erro ?? "Não foi possível responder."); return; }
    setErro(false);
    setMsg(status === "CONFIRMADO" ? "Presença confirmada. Bom culto!" : "Recusa registrada.");
    await carregar();
  }

  const pendencias: PendenciaConfirmacao[] = (eventos ?? []).flatMap((e) =>
    e.escalas
      .filter((x) => x.status === "PENDENTE")
      .map((x) => ({
        eventoId: e.id, titulo: e.titulo, dataHora: e.dataHora,
        funcao: x.funcao.nome, grupo: x.grupo?.nome ?? null,
      })),
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-indigo-900">Minhas escalas</h1>
      <p className="text-gray-600">Seus próximos cultos, com as suas funções e os louvores de cada um para ensaiar.</p>
      {eventos && <AvisoConfirmacao pendencias={pendencias} />}
      {msg && (
        <p role="status" className={erro
          ? "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"
          : "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800"}>
          {msg}
        </p>
      )}

      {eventos && eventos.length === 0 && (
        <p className={cartao}>Você não está escalado(a) nos próximos cultos. Quando houver uma escala sua, ela aparece aqui.</p>
      )}

      {eventos?.map((e) => (
        <section key={e.id} className={cartao}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold">
              {e.titulo}
              {e.modalidade && <span className={`${selo} ml-2 ${classeModalidadeCulto(e.modalidade)}`}>{rotuloModalidadeCulto[e.modalidade]}</span>}
              {e.santaCeia && <span className={`${selo} ml-2 bg-amber-100 text-amber-800`}>Santa Ceia</span>}
            </h2>
            <p className="text-sm text-gray-600">{quando.format(new Date(e.dataHora))}</p>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {e.escalas.map((x) => {
              const st = STATUS[x.status] ?? STATUS.PENDENTE;
              return (
                <span key={x.id} className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full bg-gray-50 px-3 py-1.5 ring-1 ring-gray-200">
                  <strong className="min-w-0 break-words">{x.funcao.nome}{x.grupo?.nome ? ` · ${x.grupo.nome}` : ""}</strong>
                  <span className={`${selo} ${st.classe}`}>{st.texto}</span>
                  {x.status === "PENDENTE" && (
                    <>
                      <button className="rounded-md bg-emerald-600 px-2.5 py-1 text-sm font-semibold text-white hover:bg-emerald-700"
                        onClick={() => void responder(x.id, "CONFIRMADO")}>Confirmar</button>
                      <button className="rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                        onClick={() => void responder(x.id, "RECUSADO")}>Recusar</button>
                    </>
                  )}
                  {x.status === "RECUSADO" && x.motivo && (
                    <span className="text-sm text-red-700">“{x.motivo}”</span>
                  )}
                </span>
              );
            })}
          </div>

          <h3 className="mt-4 font-bold text-indigo-900">Louvores deste culto</h3>
          {e.musicas.length === 0 ? (
            <p className="mt-1 text-sm text-gray-500">Repertório ainda não definido para este culto.</p>
          ) : (
            <>
              {(e.grupos ?? []).map((g, idxGrupo) => {
                const itens = e.musicas.filter((i) => i.grupoId === g.grupo.id);
                return (
                  <div key={g.grupo.id} className="mt-2">
                    <h4 className="font-bold text-gray-700">
                      <span className={`${selo} mr-1 bg-indigo-100 text-indigo-800`}>{idxGrupo + 1}º</span>
                      {g.grupo.nome}
                    </h4>
                    {itens.length > 0 ? (
                      <ol className="mt-1 space-y-1.5">
                        {itens.map((item, idx) => (
                          <li key={item.id} className="flex items-baseline gap-2">
                            <span className="w-6 shrink-0 font-bold text-gray-500">{idx + 1}.</span>
                            <span className="min-w-0">
                              <a href={comBase(`/musicas/${item.musica.id}`)} className="font-semibold text-indigo-800 hover:underline">
                                {item.musica.titulo}
                              </a>
                              {item.musica.artista && <span className="text-gray-600"> · {item.musica.artista}</span>}
                              {(item.tomUsado || item.musica.tomOriginal) && (
                                <span className={`${selo} ml-2 bg-indigo-100 text-indigo-800`}>
                                  Tom {item.tomUsado || item.musica.tomOriginal}
                                </span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="mt-1 text-sm text-gray-500">Nenhum louvor deste grupo ainda.</p>
                    )}
                  </div>
                );
              })}
              {e.musicas.some((i) => !i.grupoId) && (
                <div className="mt-2">
                  <h4 className="font-bold text-gray-700">Sem grupo definido</h4>
                  <ol className="mt-1 space-y-1.5">
                    {e.musicas.filter((i) => !i.grupoId).map((item, idx) => (
                      <li key={item.id} className="flex items-baseline gap-2">
                        <span className="w-6 shrink-0 font-bold text-gray-500">{idx + 1}.</span>
                        <span className="min-w-0">
                          <a href={comBase(`/musicas/${item.musica.id}`)} className="font-semibold text-indigo-800 hover:underline">
                            {item.musica.titulo}
                          </a>
                          {item.musica.artista && <span className="text-gray-600"> · {item.musica.artista}</span>}
                          {(item.tomUsado || item.musica.tomOriginal) && (
                            <span className={`${selo} ml-2 bg-indigo-100 text-indigo-800`}>
                              Tom {item.tomUsado || item.musica.tomOriginal}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}
        </section>
      ))}
      {eventos && eventos.length > 0 && (
        <p><button className={botaoSecundario} onClick={() => void carregar()}>Recarregar</button></p>
      )}
    </main>
  );
}
