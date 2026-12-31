import { beforeEach, expect, it } from "vitest";
import { type SelectedArchiveProduct, useArchiveProductStore } from "./useArchiveProductStore";

const store = () => useArchiveProductStore.getState();
const product = (id: string) => ({ id, archiveKey: `area1|${id}` }) as SelectedArchiveProduct;
const selected = () => store().selectedProducts.map((p) => p.id);
const quotation = [product("a"), product("b"), product("c")];

beforeEach(() => {
  store().clearProducts();
  useArchiveProductStore.setState({ unselectedKeys: [] });
});

it("selects the quotation products again each time the list is loaded", () => {
  store().selectFromQuotation(quotation);
  store().clearProducts();
  store().selectFromQuotation(quotation);
  store().selectFromQuotation(quotation);
  expect(selected()).toEqual(["a", "b", "c"]);
});

it("does not select a product again after the user unselected it", () => {
  store().selectFromQuotation(quotation);
  store().toggleProduct(product("b"));
  store().clearProducts(); // another sort order or filter: the list is loaded again
  store().selectFromQuotation(quotation);
  expect(selected()).toEqual(["a", "c"]);
  expect(store().unselectedKeys).toEqual(["area1|b"]);
});

it("remembers all of them after Deselect all, until they are selected again", () => {
  store().selectFromQuotation(quotation);
  store().unselectAllProducts();
  expect(selected()).toEqual([]);
  expect(store().unselectedKeys).toEqual(["area1|a", "area1|b", "area1|c"]);

  store().toggleProduct(product("a"));
  expect(store().unselectedKeys).toEqual(["area1|b", "area1|c"]);
  store().selectAllProducts(quotation);
  expect(store().unselectedKeys).toEqual([]);
});

it("keeps the selection for the same search, and clears it for another search", () => {
  store().startSearch("one");
  store().selectAllProducts(quotation);
  store().startSearch("one");
  expect(selected()).toEqual(["a", "b", "c"]);
  store().startSearch("two");
  expect(selected()).toEqual([]);
});

it("back from the quotation: unselects only what was deleted there", () => {
  store().selectAllProducts([...quotation, product("new")]);
  store().leavePage(["area1|a", "area1|b", "area1|c"]);
  store().returnToPage(["area1|a", "area1|c"]);
  expect(selected()).toEqual(["a", "c", "new"]);
  store().returnToPage([]); // nothing more was deleted
  expect(selected()).toEqual(["a", "c", "new"]);
});
