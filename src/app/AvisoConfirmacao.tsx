"use client";
import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api-client";
import { botao, comBase } from "@/lib/ui";

export type PendenciaConfirmacao = {
  eventoId: string;
  titulo: string;
  dataHora: string;
  funcao: string;
  grupo?: string | null;
};

type EventoMinhaEscala = {
  id: string; titulo: string; dataHora: string;
  escalas: { id: string; status: string; funcao: { nome: string }; grupo?: { nome: string } | null }[];
};

function extrairPendencias(eventos: EventoMinhaEscala[]): PendenciaConfirmacao[] {
  return eventos.flatMap((e) =>
    e.escalas
      .filter((x) => x.status === "PENDENTE")
      .map((x) => ({
        eventoId: e.id,
        titulo: e.titulo,
        dataHora: e.dataHora,
        funcao: x.funcao.nome,
        grupo: x.grupo?.nome ?? null,
      })),
  );
}

const quando = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

// Aviso na tela para quem foi escalado e ainda não confirmou presença.
// Sem botão de fechar: some quando a presença é confirmada/recusada em Minhas escalas.
export default function AvisoConfirmacao({ pendencias: prop }: { pendencias?: PendenciaConfirmacao[] }) {
  const [internas, setInternas] = useState<PendenciaConfirmacao[] | undefined>(undefined);

  useEffect(() => {
    if (prop) return;
    let ativo = true;
    fetchApi("/api/minhas-escalas")
      .then(async (r) => {
        if (!r.ok) return;
        const j = await r.json().catch(() => ({}));
        if (ativo) setInternas(extrairPendencias(j.eventos ?? []));
      })
      .catch(() => {});
    return () => { ativo = false; };
  }, [prop]);

  const pendencias = prop ?? internas;
  if (!pendencias?.length) return null;

  const proxima = pendencias[0];
  return (
    <section role="alert" className="rounded-2xl border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50 p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-700" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
          </svg>
        </span>
        <div className="min-w-52 flex-1">
          <p className="font-semibold text-amber-900">
            Você foi escalado{pendencias.length > 1 ? ` (${pendencias.length} confirmações pendentes)` : ""} — confirme sua presença
          </p>
          <p className="text-sm text-amber-800">
            Próximo culto: <strong>{proxima.titulo}</strong> · {quando.format(new Date(proxima.dataHora))} · {proxima.funcao}
            {proxima.grupo ? ` · ${proxima.grupo}` : ""}
          </p>
          {pendencias.length > 1 && (
            <ul className="mt-1 list-disc pl-5 text-sm text-amber-800">
              {pendencias.slice(1, 4).map((p, i) => (
                <li key={`${p.eventoId}-${p.funcao}-${p.grupo ?? ""}-${i}`}>
                  {p.titulo} · {quando.format(new Date(p.dataHora))} · {p.funcao}{p.grupo ? ` · ${p.grupo}` : ""}
                </li>
              ))}
              {pendencias.length > 4 && <li>e mais {pendencias.length - 4}…</li>}
            </ul>
          )}
        </div>
        <a href={comBase("/minhas-escalas")} className={`${botao} w-full shrink-0 sm:w-auto`}>Confirmar presença</a>
      </div>
    </section>
  );
}
