import { create } from "zustand";
import type { ProductFeature } from "../Models/product.types";
import type { ProductSearchPayload } from "../api/product.service";

export interface SelectedArchiveProduct {
  id: string;
  /** Area id + product id, because the same picture can be ordered for two areas. */
  archiveKey: string;
  name: string;
  imageUrl: string;
  wmts_url?: string;
  wms_url?: string;
  coordinates: unknown;
  geometry: unknown;

  date: string;
  acquisitionDate?: string;
  sensor: string;

  resolution?: number;
  cloud_cover?: number | string;
  incidenceAngle?: number;
  raw?: ProductFeature["properties"]["raw"];
  thumbnailUrl?: string;
}

interface ArchiveProductStore {
  selectedProducts: SelectedArchiveProduct[];
  visibleProducts: SelectedArchiveProduct[];
  loadingProductIds: string[];
  /** Unselected since the list was opened. "Add Quotation Item" removes them from the quotation. */
  unselectedKeys: string[];
  /** The search the selection belongs to. */
  searchKey: string;
  /** What was in the quotation when the user went to another page. */
  quotationKeysOnLeave: string[];
  /** Kept here, not in the panel, so the list has the same order after visiting another page. */
  sortBy: ProductSearchPayload["sortBy"];

  setSortBy: (sortBy: ProductSearchPayload["sortBy"]) => void;
  /** Another search starts without selected products. The same search keeps them. */
  startSearch: (searchKey: string) => void;
  /** The user goes to another page. The selection is kept. */
  leavePage: (quotationKeys: string[]) => void;
  /** Back from another page: unselects what was deleted from the quotation, or was submitted. */
  returnToPage: (quotationKeys: string[]) => void;
  /** Selects products that are in the quotation, except the ones the user has unselected. */
  selectFromQuotation: (products: SelectedArchiveProduct[]) => void;
  addProduct: (product: SelectedArchiveProduct) => void;
  removeProduct: (id: string) => void;

  toggleProduct: (product: SelectedArchiveProduct) => void;

  selectAllProducts: (products: SelectedArchiveProduct[]) => void;
  unselectAllProducts: () => void;
  clearProducts: () => void;

  toggleVisibility: (product: SelectedArchiveProduct) => void;
  showSelectedProducts: () => void;
  hideAllProducts: () => void;

  setProductLoading: (id: string, loading: boolean) => void;
  isProductLoading: (id: string) => boolean;

  isSelected: (id: string) => boolean;
  isVisible: (id: string) => boolean;
}

export const useArchiveProductStore = create<ArchiveProductStore>((set, get) => ({
  selectedProducts: [],
  visibleProducts: [],
  loadingProductIds: [],
  unselectedKeys: [],
  searchKey: "",
  quotationKeysOnLeave: [],
  sortBy: "-date", // "Default (Date & Cloud)"

  setSortBy: (sortBy) => set({ sortBy }),

  startSearch: (searchKey) => {
    if (searchKey === get().searchKey) return;
    get().clearProducts();
    set({ searchKey, quotationKeysOnLeave: [] });
  },

  leavePage: (quotationKeysOnLeave) => set({ quotationKeysOnLeave }),

  returnToPage: (quotationKeys) =>
    set((state) => {
      const deleted = new Set(state.quotationKeysOnLeave);
      quotationKeys.forEach((key) => deleted.delete(key));
      if (!deleted.size) return { quotationKeysOnLeave: [] };
      const keep = (product: SelectedArchiveProduct) => !deleted.has(product.archiveKey);
      return {
        quotationKeysOnLeave: [],
        selectedProducts: state.selectedProducts.filter(keep),
        visibleProducts: state.visibleProducts.filter(keep),
      };
    }),

  selectFromQuotation: (products) =>
    set((state) => {
      const skip = new Set([
        ...state.unselectedKeys,
        ...state.selectedProducts.map((p) => p.archiveKey),
      ]);
      return {
        selectedProducts: [
          ...state.selectedProducts,
          ...products.filter((p) => !skip.has(p.archiveKey)),
        ],
      };
    }),

  addProduct: (product) =>
    set((state) => ({
      selectedProducts: [...state.selectedProducts, product],
    })),

  removeProduct: (id) =>
    set((state) => ({
      selectedProducts: state.selectedProducts.filter((product) => product.id !== id),
      visibleProducts: state.visibleProducts.filter((product) => product.id !== id),
      loadingProductIds: state.loadingProductIds.filter((productId) => productId !== id),
    })),

  toggleProduct: (product) =>
    set((state) => {
      const exists = state.selectedProducts.some((x) => x.id === product.id);

      return {
        selectedProducts: exists
          ? state.selectedProducts.filter((x) => x.id !== product.id)
          : [...state.selectedProducts, product],

        unselectedKeys: exists
          ? [...state.unselectedKeys, product.archiveKey]
          : state.unselectedKeys.filter((key) => key !== product.archiveKey),

        visibleProducts: exists
          ? state.visibleProducts.filter((x) => x.id !== product.id)
          : state.visibleProducts,

        loadingProductIds: exists
          ? state.loadingProductIds.filter((id) => id !== product.id)
          : state.loadingProductIds,
      };
    }),

  selectAllProducts: (products) =>
    set((state) => {
      const keys = new Set(products.map((p) => p.archiveKey));
      return {
        selectedProducts: products,
        unselectedKeys: state.unselectedKeys.filter((key) => !keys.has(key)),
      };
    }),

  unselectAllProducts: () =>
    set((state) => ({
      selectedProducts: [],
      unselectedKeys: [...state.unselectedKeys, ...state.selectedProducts.map((p) => p.archiveKey)],
      visibleProducts: [],
      loadingProductIds: [],
    })),

  // The list is loaded again. What the user unselected is kept.
  clearProducts: () =>
    set({
      selectedProducts: [],
      visibleProducts: [],
      loadingProductIds: [],
    }),

  // Individual eye toggle
  toggleVisibility: (product) =>
    set((state) => {
      const visible = state.visibleProducts.some((x) => x.id === product.id);

      if (visible) {
        return {
          visibleProducts: state.visibleProducts.filter((x) => x.id !== product.id),
          loadingProductIds: state.loadingProductIds.filter((id) => id !== product.id),
        };
      }

      return {
        visibleProducts: [...state.visibleProducts, product],
        loadingProductIds: (product.wmts_url || product.imageUrl || product.wms_url)
          ? [...new Set([...state.loadingProductIds, product.id])]
          : state.loadingProductIds,
      };
    }),

  // Show all selected products on map
  showSelectedProducts: () =>
    set((state) => ({
      visibleProducts: state.selectedProducts,
      loadingProductIds: [
        ...new Set([
          ...state.loadingProductIds,
          ...state.selectedProducts.filter((p) => p.wmts_url || p.imageUrl || p.wms_url).map((p) => p.id),
        ]),
      ],
    })),

  // Hide all products from map
  hideAllProducts: () =>
    set({
      visibleProducts: [],
      loadingProductIds: [],
    }),

  setProductLoading: (id, loading) =>
    set((state) => ({
      loadingProductIds: loading
        ? state.loadingProductIds.includes(id)
          ? state.loadingProductIds
          : [...state.loadingProductIds, id]
        : state.loadingProductIds.filter((productId) => productId !== id),
    })),

  isProductLoading: (id) => get().loadingProductIds.includes(id),

  isSelected: (id) => get().selectedProducts.some((product) => product.id === id),

  isVisible: (id) => get().visibleProducts.some((product) => product.id === id),
}));
