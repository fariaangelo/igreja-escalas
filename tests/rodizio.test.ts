import { expect, it } from "vitest";
import { escolherPessoas, indiceRodizio, indisponivelEm } from "@/server/services/rodizio";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
it("sexta e domingo iguais; semana seguinte alterna", () => {
  const i = (s: string) => indiceRodizio(d(s), d("2026-11-23"), 1, 2);
  expect(i("2026-12-11")).toBe(i("2026-12-13"));
  expect(i("2026-12-18")).not.toBe(i("2026-12-11"));
});

it("escolherPessoas roda a lista e pula indisponível", () => {
  expect(escolherPessoas(["a", "b", "c"], 1, 2, (id) => id !== "b")).toEqual(["c", "a"]);
  expect(escolherPessoas(["a", "b"], 0, 5, () => true)).toEqual(["a", "b"]); // não repete
  expect(escolherPessoas([], 0, 1, () => true)).toEqual([]);
});

it("indisponivelEm respeita início e fim do período", () => {
  const periodos = [
    { usuarioId: "a", inicio: "2026-12-10", fim: "2026-12-12" },
    { usuarioId: "b", inicio: "2026-12-20", fim: "2026-12-20" },
  ];
  expect(indisponivelEm(periodos, "a", "2026-12-10")).toBe(true);
  expect(indisponivelEm(periodos, "a", "2026-12-12")).toBe(true);
  expect(indisponivelEm(periodos, "a", "2026-12-13")).toBe(false);
  expect(indisponivelEm(periodos, "b", "2026-12-12")).toBe(false);
});
