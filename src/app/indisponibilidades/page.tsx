"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { campo, rotulo, botao, botaoSecundario, botaoPerigo, cartao, tituloSecao, selo, comBase } from "@/lib/ui";

type Periodo = {
  id: string; usuarioId: string; dataInicio: string; dataFim: string; motivo: string | null;
  usuario: { nome: string };
};
type Usuario = { id: string; nome: string; email: string };
type Dados = { admin: boolean; euId: string; usuarios: Usuario[]; indisponibilidades: Periodo[] };
type Form = { id?: string; usuarioId: string; inicio: string; fim: string; motivo: string };

const hoje = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD local
const fmt = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const dias = (p: Periodo) => Math.round((Number(new Date(p.dataFim)) - Number(new Date(p.dataInicio))) / 86_400_000) + 1;
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";

export default function Indisponibilidades() {
  const [dados, setDados] = useState<Dados>();
  const [pessoa, setPessoa] = useState("");
  const [form, setForm] = useState<Form>();
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);

  async function carregar() {
    const r = await fetchApi("/api/indisponibilidades");
    if (r.status === 401) return void (window.location.href = comBase("/login"));
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setDados(j);
      if (j.admin && !pessoa) setPessoa(j.euId);
    } else { setOk(false); setMsg(j.erro ?? "Não foi possível carregar."); }
  }
  useEffect(() => { carregar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function salvar() {
    if (!form) return;
    if (!form.inicio || !form.fim || form.fim < form.inicio) {
      setOk(false); setMsg("Confira as datas: a final não pode ser anterior à inicial."); return;
    }
    const r = await postJson("/api/indisponibilidades", { ...form, motivo: form.motivo.trim() || undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível salvar."); return; }
    setOk(true); setMsg("Período salvo.");
    setForm(undefined);
    await carregar();
  }

  async function excluir(p: Periodo) {
    if (!window.confirm(`Excluir o período de ${fmt(p.dataInicio.slice(0, 10))} a ${fmt(p.dataFim.slice(0, 10))}?`)) return;
    const r = await fetchApi(`/api/indisponibilidades?id=${p.id}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setOk(false); setMsg(j.erro ?? "Não foi possível excluir."); return; }
    setOk(true); setMsg("Período excluído.");
    await carregar();
  }

  const visiveis = [...(dados?.indisponibilidades ?? [])]
    .filter((p) => !dados?.admin || p.usuarioId === pessoa)
    .sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));
  const hojeISO = hoje();

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-indigo-900">
        {dados?.admin ? "Indisponibilidades" : "Minhas indisponibilidades"}
      </h1>
      <p className="text-gray-600">
        Cadastre férias, viagens e outros períodos em que você <strong>não pode ser escalado</strong>.
        A geração automática da escala pula esses períodos, e a escala manual avisa/escolhe outra pessoa.
      </p>
      {msg && <p role="status" className={ok ? avisoOk : avisoErro}>{msg}</p>}

      {dados?.admin && (
        <div>
          <label className={rotulo} htmlFor="indisp-pessoa">Pessoa</label>
          <select id="indisp-pessoa" className={campo} value={pessoa} onChange={(e) => { setPessoa(e.target.value); setForm(undefined); }}>
            {dados.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}{u.id === dados.euId ? " (você)" : ""}</option>)}
          </select>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={tituloSecao}>Períodos cadastrados</h2>
        {!form && (
          <button className={botao} disabled={!dados || (dados.admin && !pessoa)}
            onClick={() => setForm({ usuarioId: dados?.admin ? pessoa : (dados?.euId ?? ""), inicio: hojeISO, fim: hojeISO, motivo: "" })}>
            Novo período
          </button>
        )}
      </div>

      {dados && visiveis.length === 0 && !form && (
        <p className={cartao}>Nenhum período cadastrado{dados.admin ? " para esta pessoa" : ""}. Use “Novo período” para lançar férias ou ausência.</p>
      )}
      {visiveis.map((p) => {
        const encerrado = p.dataFim.slice(0, 10) < hojeISO;
        return (
          <article key={p.id} className={`${cartao} flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <p className="font-bold">
                {fmt(p.dataInicio.slice(0, 10))} a {fmt(p.dataFim.slice(0, 10))}{" "}
                <span className={`${selo} ${encerrado ? "bg-gray-200 text-gray-600" : "bg-indigo-100 text-indigo-800"}`}>
                  {dias(p)} dia(s){encerrado ? " · encerrado" : ""}
                </span>
              </p>
              <p className="text-sm text-gray-600">
                {p.usuario.nome}{p.motivo ? ` · ${p.motivo}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <button className={botaoSecundario} onClick={() => setForm({
                id: p.id, usuarioId: p.usuarioId,
                inicio: p.dataInicio.slice(0, 10), fim: p.dataFim.slice(0, 10), motivo: p.motivo ?? "",
              })}>Editar</button>
              <button className={botaoPerigo} onClick={() => void excluir(p)}>Excluir</button>
            </div>
          </article>
        );
      })}

      {form && (
        <section className={`${cartao} space-y-4`}>
          <h2 className={tituloSecao}>{form.id ? "Editar período" : "Novo período"}</h2>
          {dados?.admin && (
            <div>
              <label className={rotulo} htmlFor="indisp-form-pessoa">Pessoa</label>
              <select id="indisp-form-pessoa" className={campo} value={form.usuarioId}
                onChange={(e) => setForm({ ...form, usuarioId: e.target.value })}>
                {dados.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={rotulo} htmlFor="indisp-inicio">Data inicial</label>
              <input id="indisp-inicio" type="date" className={campo} value={form.inicio}
                onChange={(e) => setForm({ ...form, inicio: e.target.value })} />
            </div>
            <div>
              <label className={rotulo} htmlFor="indisp-fim">Data final</label>
              <input id="indisp-fim" type="date" className={campo} value={form.fim}
                onChange={(e) => setForm({ ...form, fim: e.target.value })} />
            </div>
          </div>
          <div>
            <label className={rotulo} htmlFor="indisp-motivo">Motivo (opcional)</label>
            <input id="indisp-motivo" className={campo} placeholder="Ex.: Férias, viagem, cirurgia…"
              value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <button className={botao} onClick={() => void salvar()}>Salvar período</button>
            <button className={botaoSecundario} onClick={() => setForm(undefined)}>Cancelar</button>
          </div>
        </section>
      )}
    </main>
  );
}
