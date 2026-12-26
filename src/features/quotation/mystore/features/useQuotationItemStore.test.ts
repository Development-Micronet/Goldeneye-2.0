import { beforeEach, expect, it } from "vitest";
import { useQuotationItemStore } from "./useQuotationItemStore";

const store = () => useQuotationItemStore.getState();
const product = (archiveKey: string) => ({ item: archiveKey, area: 25, price: 0, archiveKey });
const rows = () => store().quotationItem.map((row) => `${row.item} ₹${row.price}`);

beforeEach(() => store().resetQuotationItems());

it("adds only the products that are not in the quotation yet", () => {
  store().syncArchiveItems([product("area1|a"), product("area1|b")], []);
  store().updateQuotationItem({ index: 0, field: "price", value: 100 });
  store().updateTechSpec({ index: 0, specIndex: 0, value: "typed by the user" });

  const all = [product("area1|a"), product("area1|b"), product("area1|c")];
  expect(store().syncArchiveItems(all, [])).toEqual({ added: 1, removed: 0 });
  expect(rows()).toEqual(["area1|a ₹100", "area1|b ₹0", "area1|c ₹0"]);
  expect(store().quotationItem[0].techSpecs?.[0]).toBe("typed by the user");
});

it("removes the unselected products and nothing else", () => {
  store().syncArchiveItems([product("area1|a"), product("area1|b"), product("area2|a")], []);
  store().addQuotationItem({ item: "typed by hand", price: 5 });

  expect(store().syncArchiveItems([product("area1|b")], ["area1|a"])).toEqual({
    added: 0,
    removed: 1,
  });
  expect(rows()).toEqual(["area1|b ₹0", "area2|a ₹0", "typed by hand ₹5"]);
});

it("can remove the last product, when nothing is selected any more", () => {
  store().syncArchiveItems([product("area1|a")], []);
  expect(store().syncArchiveItems([], ["area1|a"])).toEqual({ added: 0, removed: 1 });
  expect(rows()).toEqual([]);
});
