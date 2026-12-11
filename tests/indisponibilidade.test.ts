import { expect, it } from "vitest";
import { periodoValido, sobrepoe } from "@/server/services/indisponibilidade";

it("sobrepoe detecta toque e intervalo contido, e libera semanas vizinhas", () => {
  expect(sobrepoe("2027-01-10", "2027-01-12", "2027-01-12", "2027-01-15")).toBe(true);
  expect(sobrepoe("2027-01-10", "2027-01-12", "2027-01-01", "2027-01-31")).toBe(true);
  expect(sobrepoe("2027-01-10", "2027-01-12", "2027-01-13", "2027-01-15")).toBe(false);
});

it("periodoValido rejeita fim antes do início e data inexistente", () => {
  expect(periodoValido("2027-01-10", "2027-01-12")).toBe(true);
  expect(periodoValido("2027-01-12", "2027-01-10")).toBe(false);
  expect(periodoValido("2027-02-31", "2027-03-01")).toBe(false);
});
