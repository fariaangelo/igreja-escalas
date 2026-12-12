import { describe, expect, it } from "vitest";
import {
  podeAdministrar, podeAtivarVagaOpcional, podeCadastrarMusica, podeEscalarArea,
  podeMontarRepertorio, podeResponderEscala, gruposLiderados, exigir, type Contexto,
} from "@/server/auth/permissoes";
import { HttpError } from "@/server/http";

const base: Contexto = {
  id: "u1", igrejaId: "i1", nome: "Teste", email: "t@x.com", papelGlobal: "MEMBRO", grupos: {}, areas: {},
};
const com = (p: Partial<Contexto>): Contexto => ({ ...base, ...p });

describe("permissões (RBAC)", () => {
  it("só admin administra", () => {
    expect(podeAdministrar(com({ papelGlobal: "ADMIN" }))).toBe(true);
    expect(podeAdministrar(com({ grupos: { g1: "LIDER" }, areas: { a1: "COORDENADOR" } }))).toBe(false);
  });

  it("líder de louvor: edita louvores e escala de louvor, mas não administra", () => {
    const ll = com({ papelGlobal: "LIDER_LOUVOR" });
    expect(podeAdministrar(ll)).toBe(false);
    expect(podeCadastrarMusica(ll)).toBe(true);
    expect(podeMontarRepertorio(ll, ["qualquerGrupo"])).toBe(true);
    expect(podeMontarRepertorio(ll, [])).toBe(false);
    expect(podeEscalarArea(ll, "qualquer")).toBe(false); // função de louvor é checada no serviço, não aqui
  });

  it("pastor acompanha tudo, mas NÃO é gestor (só ADMIN tem todas as configurações)", () => {
    const p = com({ papelGlobal: "PASTOR" });
    expect(podeAdministrar(p)).toBe(false);
    expect(podeCadastrarMusica(p)).toBe(true);
    expect(podeEscalarArea(p, "qualquer")).toBe(true);
    expect(podeMontarRepertorio(p, ["qualquer"])).toBe(true);
  });

  it("gruposLiderados lista só os grupos em que é LIDER", () => {
    expect(gruposLiderados(com({ grupos: { g1: "LIDER", g2: "MEMBRO", g3: "LIDER" } })))
      .toEqual(["g1", "g3"]);
  });

  it("líder de grupo cadastra música; membro comum não", () => {
    expect(podeCadastrarMusica(com({ grupos: { g1: "LIDER" } }))).toBe(true);
    expect(podeCadastrarMusica(com({ grupos: { g1: "MEMBRO" } }))).toBe(false);
    expect(podeCadastrarMusica(base)).toBe(false);
  });

  it("líder monta repertório só dos grupos que lidera", () => {
    const c = com({ grupos: { boaObra: "LIDER", altares: "MEMBRO" } });
    expect(podeMontarRepertorio(c, ["boaObra"])).toBe(true);
    expect(podeMontarRepertorio(c, ["altares"])).toBe(false);
    expect(podeMontarRepertorio(c, ["altares", "boaObra"])).toBe(true);
  });

  it("papel é por área: líder no louvor e membro na técnica", () => {
    const c = com({ grupos: { g1: "LIDER" }, areas: { tecnica: "MEMBRO" } });
    expect(podeEscalarArea(c, "tecnica")).toBe(false);
    expect(podeCadastrarMusica(c)).toBe(true);
  });

  it("coordenador escala e ativa vaga opcional só na sua área", () => {
    const c = com({ areas: { tecnica: "COORDENADOR", transmissao: "MEMBRO" } });
    expect(podeEscalarArea(c, "tecnica")).toBe(true);
    expect(podeAtivarVagaOpcional(c, "tecnica")).toBe(true);
    expect(podeEscalarArea(c, "transmissao")).toBe(false);
  });

  it("admin escala qualquer área e qualquer grupo", () => {
    const a = com({ papelGlobal: "ADMIN" });
    expect(podeEscalarArea(a, "qualquer")).toBe(true);
    expect(podeMontarRepertorio(a, ["qualquer"])).toBe(true);
  });

  it("só o próprio escalado confirma/recusa (nem admin, nem líder)", () => {
    const escala = { usuarioId: "u1" };
    expect(podeResponderEscala(com({ id: "u1" }), escala)).toBe(true);
    expect(podeResponderEscala(com({ id: "u2", papelGlobal: "ADMIN" }), escala)).toBe(false);
    expect(podeResponderEscala(com({ id: "u3", grupos: { g: "LIDER" } }), escala)).toBe(false);
  });

  it("exigir lança 403 sem permissão", () => {
    expect(() => exigir(true)).not.toThrow();
    try {
      exigir(false);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(HttpError);
      expect((e as HttpError).status).toBe(403);
    }
  });
});
