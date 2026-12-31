import { expect, it } from "vitest";
import { isProviderSelected } from "./useproductStore";

const providers = [
  { name: "airbus", sensors: ["PNEO", "PHR"].map((id) => ({ id, name: id, productTypes: [] })) },
  { name: "sentinel", sensors: [{ id: "S2", name: "Sentinel 2", productTypes: [] }] },
  { name: "planet", sensors: [] },
];
const selected = (selectedProvider: string, selectedSensors: string[], list = providers) =>
  isProviderSelected({ providers: list, selectedProvider, selectedSensors });

it("is selected when one product of the provider is selected", () => {
  expect(selected("airbus", ["PHR"])).toBe(true);
  expect(selected("Airbus", ["PHR"])).toBe(true);
});

it("is not selected when the products were cleared or belong to another provider", () => {
  expect(selected("airbus", [])).toBe(false);
  expect(selected("airbus", ["S2"])).toBe(false);
});

it("is not selected when the user has no such provider", () => {
  expect(selected("maxar", ["PHR"])).toBe(false);
  expect(selected("", ["PHR"])).toBe(false);
});

it("is selected when the provider has no products to choose from", () => {
  expect(selected("planet", [])).toBe(true);
});

it("does not say anything before the providers are loaded", () => {
  expect(selected("airbus", [], [])).toBe(true);
});
