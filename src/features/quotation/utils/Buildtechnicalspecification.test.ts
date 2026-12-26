import { beforeEach, expect, it } from "vitest";
import { useQuotationItemStore } from "../mystore/features/useQuotationItemStore";
import { groupItems } from "../assets/preview/Preview";
import { getSwath, rowsWithSameSpecs } from "./Buildtechnicalspecification";

const store = () => useQuotationItemStore.getState();
const swath = (index = 0) => store().quotationItem[index].techSpecs?.find((s) => /^Swath/.test(s));
const setSwath = (value: string) => {
  const specIndex = store().quotationItem[0].techSpecs!.findIndex((s) => /^Swath/.test(s));
  store().updateTechSpec({ index: 0, specIndex, value });
};
const change = (field: string, value: string) =>
  store().updateQuotationItem({ index: 0, field, value });

beforeEach(() => store().resetQuotationItems());

it.each([
  ["Pléiades Neo-0.3m", "Swath: 14 km"],
  ["Pleiades-Neo-0.3m-MONO", "Swath: 14 km"],
  ["Pléiades-0.5m", "Swath: 20 km"],
  ["Pleiades-0.5m-STEREO", "Swath: 20 km"],
  ["SPOT-1.5m", "Swath: 60 km"],
  ["SPOT 6/7", "Swath: 60 km"],
  ["UK-DMC2-22M", "Swath: Standard"],
  ["", "Swath: Standard"],
])("%s has %s", (name, expected) => expect(getSwath(name)).toBe(expected));

it("follows the product name while it is typed", () => {
  store().addQuotationItem({ item: "", techSpecs: ["Cloud Cover: ≤ 10%"] });
  change("item", "Pléiades");
  expect(swath()).toBe("Swath: 20 km");
  change("item", "Pléiades Neo");
  expect(store().quotationItem[0].techSpecs).toEqual(["Cloud Cover: ≤ 10%", "Swath: 14 km"]);
});

it("keeps Standard when the user chose it", () => {
  store().addQuotationItem({ item: "Pléiades-0.5m" });
  setSwath("Swath: Standard");
  change("geometricprocessing", "Pansharpened");
  change("item", "SPOT-1.5m");
  expect(swath()).toBe("Swath: Standard");
  expect(store().quotationItem[0].techSpecs).toContain("Geo Processing: Pansharpened");
});

it("does not mix the swath of different products, in the form or in the PDF", () => {
  ["Pléiades-0.5m", "SPOT-1.5m", "Pléiades-0.5m"].forEach((item) =>
    store().addQuotationItem({ item }),
  );
  const items = store().quotationItem;
  expect(rowsWithSameSpecs(items, [0, 1, 2], 0)).toEqual([0, 2]);
  expect(groupItems(items).map((g: any) => g.items.length)).toEqual([2, 1]);
});
