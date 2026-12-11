"use client";
import { useEffect, useState } from "react";
import { fetchApi, postJson } from "@/lib/api-client";
import { campo, rotulo, botao, botaoSecundario, botaoPerigo, cartao, tituloSecao, selo, comBase } from "@/lib/ui";

type Area = { id: string; nome: string; funcoes: { id: string; nome: string }[] };
type Culto = { id: string; nome: string; diaSemana: number; hora: string };
type Grupo = { id: string; nome: string };
type Usuario = { id: string; nome: string; ativo: boolean; funcoes: { funcaoId: string }[] };
type Regra = {
  id: string; modeloId: string; funcaoId: string; tipo: string; grupoId: string | null;
  unidade: string; aCadaSemanas: number; ancora: string | null;
  modelo: { nome: string; diaSemana: number; hora: string };
  funcao: { nome: string; area?: { nome: string } };
  grupo: { nome: string } | null;
  pessoas: { usuarioId: string; ordem: number; usuario: { nome: string } }[];
};
type Dados = { areas: Area[]; cultos: Culto[]; grupos: Grupo[]; usuarios: Usuario[]; regras: Regra[] };
type Form = {
  id?: string; modeloId: string; funcaoId: string; regraTipo: "FIXO" | "RODIZIO";
  grupoId: string; unidade: "CULTO" | "FIM_DE_SEMANA"; aCadaSemanas: number;
  ancora: string; pessoaIds: string[];
};

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const segundaAtual = () => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("sv-SE"); // YYYY-MM-DD local
};
const fmtData = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";
const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";

export default function Regras() {
  const [dados, setDados] = useState<Dados>();
  const [form, setForm] = useState<Form>();
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(true);

  async function carregar() {
    const r = await fetchApi("/api/config");
    if (r.status === 401) return void (window.location.href = comBase("/login"));
    const j = await r.json().catch(() => ({}));
    if (r.ok) setDados(j);
    else { setOk(false); setMsg(j.erro ?? "Não foi possível carregar."); }
  }
  useEffect(() => { carregar(); }, []);

  async function enviar(corpo: object): Promise<boolean> {
    const r = await postJson("/api/config", corpo);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setOk(false);
      setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar.");
      return false;
    }
    setOk(true); setMsg("Salvo.");
    await carregar();
    return true;
  }

  function novaRegra(): Form {
    return {
      modeloId: dados?.cultos[0]?.id ?? "",
      funcaoId: dados?.areas.flatMap((a) => a.funcoes)[0]?.id ?? "",
      regraTipo: "RODIZIO", grupoId: "", unidade: "FIM_DE_SEMANA",
      aCadaSemanas: 1, ancora: segundaAtual(), pessoaIds: [],
    };
  }
  function editarRegra(r: Regra): Form {
    return {
      id: r.id, modeloId: r.modeloId, funcaoId: r.funcaoId,
      regraTipo: r.tipo === "RODIZIO" ? "RODIZIO" : "FIXO",
      grupoId: r.grupoId ?? "", unidade: r.unidade === "FIM_DE_SEMANA" ? "FIM_DE_SEMANA" : "CULTO",
      aCadaSemanas: r.aCadaSemanas || 1,
      ancora: r.ancora ? r.ancora.slice(0, 10) : segundaAtual(),
      pessoaIds: r.pessoas.map((p) => p.usuarioId),
    };
  }

  const candidatos = (dados?.usuarios ?? []).filter((u) => u.ativo && form && u.funcoes.some((f) => f.funcaoId === form.funcaoId));
  const nomePessoa = (id: string) => dados?.usuarios.find((u) => u.id === id)?.nome ?? "?";

  function alternarPessoa(usuarioId: string, marcado: boolean) {
    if (!form) return;
    setForm({ ...form, pessoaIds: marcado ? [...form.pessoaIds, usuarioId] : form.pessoaIds.filter((id) => id !== usuarioId) });
  }
  function moverPessoa(indice: number, direcao: -1 | 1) {
    if (!form) return;
    const ids = [...form.pessoaIds];
    const outro = indice + direcao;
    if (outro < 0 || outro >= ids.length) return;
    [ids[indice], ids[outro]] = [ids[outro], ids[indice]];
    setForm({ ...form, pessoaIds: ids });
  }

  async function salvar() {
    if (!form) return;
    if (!form.modeloId || !form.funcaoId) { setOk(false); setMsg("Escolha o culto e a função."); return; }
    if (form.pessoaIds.length === 0) { setOk(false); setMsg("Escolha ao menos uma pessoa para a regra."); return; }
    if (form.regraTipo === "RODIZIO" && !form.ancora) { setOk(false); setMsg("Informe a data âncora do rodízio (a segunda-feira inicial)."); return; }
    if (await enviar({
      ...form, tipo: "regra",
      grupoId: form.grupoId || null,
      ancora: form.regraTipo === "RODIZIO" ? form.ancora : null,
    })) setForm(undefined);
  }

  async function excluir(r: Regra) {
    if (window.confirm(`Excluir a regra de ${r.funcao.nome} em ${r.modelo.nome}? As próximas gerações não escalarão mais ninguém automaticamente nesta função.`))
      await enviar({ tipo: "regra_excluir", id: r.id });
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-[#1e3a8a]">Regras de escala</h1>
        {!form && <button className={botao} onClick={() => setForm(novaRegra())} disabled={!dados}>Nova regra</button>}
      </div>
      <p className="text-gray-600">
        A regra define <strong>quem é escalado automaticamente</strong> ao gerar o mês, para cada combinação de culto + função:
        <strong> fixo</strong> (sempre as mesmas pessoas, na ordem) ou <strong>rodízio</strong> (alterna a cada
        semana a partir da data âncora). Quem estiver indisponível na data é pulado.
      </p>
      {msg && <p role="status" className={ok ? avisoOk : avisoErro}>{msg}</p>}

      {!form && dados && dados.regras.length === 0 && (
        <p className={cartao}>Nenhuma regra cadastrada. Sem regra, as vagas nascem “Em aberto” e precisam ser atribuídas manualmente na escala.</p>
      )}
      {!form && dados?.regras.map((r) => (
        <article key={r.id} className={`${cartao} space-y-2`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">
              {r.modelo.nome} · {r.funcao.area?.nome ? `${r.funcao.area.nome} — ` : ""}{r.funcao.nome}{" "}
              <span className={`${selo} ${r.tipo === "RODIZIO" ? "bg-indigo-100 text-indigo-800" : "bg-gray-200 text-gray-700"}`}>
                {r.tipo === "RODIZIO" ? "Rodízio" : "Fixo"}
              </span>
            </p>
            <span className="flex gap-2">
              <button className={botaoSecundario} onClick={() => setForm(editarRegra(r))}>Editar</button>
              <button className={botaoPerigo} onClick={() => void excluir(r)}>Excluir</button>
            </span>
          </div>
          <p className="text-sm text-gray-600">
            {DIAS[r.modelo.diaSemana]} às {r.modelo.hora}
            {r.tipo === "RODIZIO" && ` · alterna a cada ${r.aCadaSemanas} semana(s) · ${r.unidade === "FIM_DE_SEMANA" ? "mesma pessoa na sexta e no domingo do fim de semana" : "por culto"} · âncora ${r.ancora ? fmtData(r.ancora.slice(0, 10)) : "—"}`}
            {r.grupo && ` · grupo ${r.grupo.nome}`}
          </p>
          <ol className="list-decimal space-y-0.5 pl-5 text-base">
            {r.pessoas.map((p) => <li key={p.usuarioId}>{p.usuario.nome}</li>)}
          </ol>
        </article>
      ))}

      {form && (
        <section className={`${cartao} space-y-4`}>
          <h2 className={tituloSecao}>{form.id ? "Editar regra" : "Nova regra"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={rotulo} htmlFor="regra-culto">Culto</label>
              <select id="regra-culto" className={campo} value={form.modeloId} onChange={(e) => setForm({ ...form, modeloId: e.target.value })}>
                <option value="">Escolha o culto…</option>
                {dados?.cultos.map((c) => <option key={c.id} value={c.id}>{c.nome} ({DIAS[c.diaSemana]} {c.hora})</option>)}
              </select>
            </div>
            <div>
              <label className={rotulo} htmlFor="regra-funcao">Função</label>
              <select id="regra-funcao" className={campo} value={form.funcaoId}
                onChange={(e) => setForm({ ...form, funcaoId: e.target.value, pessoaIds: form.pessoaIds.filter((id) => (dados?.usuarios.find((u) => u.id === id)?.funcoes.some((f) => f.funcaoId === e.target.value))) })}>
                <option value="">Escolha a função…</option>
                {dados?.areas.map((a) => (
                  <optgroup key={a.id} label={a.nome}>
                    {a.funcoes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className={rotulo} htmlFor="regra-tipo">Tipo</label>
              <select id="regra-tipo" className={campo} value={form.regraTipo}
                onChange={(e) => setForm({ ...form, regraTipo: e.target.value as Form["regraTipo"] })}>
                <option value="FIXO">Fixo — sempre as mesmas pessoas</option>
                <option value="RODIZIO">Rodízio — alterna pela lista</option>
              </select>
            </div>
            <div>
              <label className={rotulo} htmlFor="regra-grupo">Grupo (opcional)</label>
              <select id="regra-grupo" className={campo} value={form.grupoId} onChange={(e) => setForm({ ...form, grupoId: e.target.value })}>
                <option value="">Sem grupo específico</option>
                {dados?.grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
              </select>
            </div>
          </div>

          {form.regraTipo === "RODIZIO" && (
            <div className="grid gap-3 rounded-xl bg-indigo-50 p-3 sm:grid-cols-3">
              <div>
                <label className={rotulo} htmlFor="regra-unidade">Unidade do rodízio</label>
                <select id="regra-unidade" className={campo} value={form.unidade}
                  onChange={(e) => setForm({ ...form, unidade: e.target.value as Form["unidade"] })}>
                  <option value="FIM_DE_SEMANA">Fim de semana (sexta+domingo iguais)</option>
                  <option value="CULTO">Por culto</option>
                </select>
              </div>
              <div>
                <label className={rotulo} htmlFor="regra-semanas">A cada (semanas)</label>
                <input id="regra-semanas" type="number" min={1} max={12} className={campo} value={form.aCadaSemanas}
                  onChange={(e) => setForm({ ...form, aCadaSemanas: Math.max(1, Number(e.target.value) || 1) })} />
              </div>
              <div>
                <label className={rotulo} htmlFor="regra-ancora">Data âncora (1ª pessoa)</label>
                <input id="regra-ancora" type="date" className={campo} value={form.ancora}
                  onChange={(e) => setForm({ ...form, ancora: e.target.value })} />
              </div>
            </div>
          )}

          <fieldset>
            <legend className="font-bold">Pessoas da regra (na ordem)</legend>
            <p className="text-sm text-gray-600">Somente pessoas ativas <strong>com esta função</strong> aparecem. A ordem abaixo é a ordem do rodízio (ou das primeiras vagas, no fixo).</p>
            {candidatos.length === 0 && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                Nenhuma pessoa ativa com esta função. Atribua a função em{" "}
                <a href={comBase("/config")} className="font-semibold underline">Configurações → Pessoas × funções</a>.
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5">
              {candidatos.map((u) => (
                <label key={u.id} className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4" checked={form.pessoaIds.includes(u.id)}
                    onChange={(e) => alternarPessoa(u.id, e.target.checked)} />
                  {u.nome}
                </label>
              ))}
            </div>
            {form.pessoaIds.length > 0 && (
              <ol className="mt-3 space-y-1.5">
                {form.pessoaIds.map((id, i) => (
                  <li key={id} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-1.5">
                    <span><strong>{i + 1}.</strong> {nomePessoa(id)}</span>
                    <span className="flex gap-1.5">
                      <button className={botaoSecundario} disabled={i === 0} onClick={() => moverPessoa(i, -1)}>Subir</button>
                      <button className={botaoSecundario} disabled={i === form.pessoaIds.length - 1} onClick={() => moverPessoa(i, 1)}>Descer</button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </fieldset>

          <div className="flex gap-2">
            <button className={botao} onClick={() => void salvar()}>Salvar regra</button>
            <button className={botaoSecundario} onClick={() => setForm(undefined)}>Cancelar</button>
          </div>
        </section>
      )}
    </main>
  );
}
