import { create } from "zustand";
import {
  buildTechSpecs,
  dropdownText,
  followTypedSpec,
  isDropdownField,
  renameProduct,
  setDropdownSpec,
} from "../../utils/Buildtechnicalspecification";

const calculateAmount = (area: any, price: any) =>
  (parseFloat(area) || 0) * (parseFloat(price) || 0);

export interface QuotationItem {
  item: string;
  unit?: string;
  area?: any;
  price?: any;
  amount?: number;
  cloud_cover?: any;
  angle?: any;
  date?: string;
  geometricprocessing?: string;
  spectralbands?: string;
  task_type?: string;
  techSpecs?: any[];
  /** Only on rows added from Archive Search: the key of that product in the list. */
  archiveKey?: string;
  [key: string]: any;
}

interface QuotationItemStore {
  quotationItem: QuotationItem[];
  addQuotationItem: (item?: Partial<QuotationItem>) => void;
  updateQuotationItem: (payload: { index: number; field: string; value: any }) => void;
  changeAllItems: (change: (item: QuotationItem) => QuotationItem) => void;
  removeQuotationItem: (index: number) => void;
  setQuotationItems: (items: QuotationItem[]) => void;
  /**
   * Makes the quotation match the archive list: adds the selected products that are not in it yet
   * and removes the ones that were unselected. All other rows stay as they are.
   */
  syncArchiveItems: (
    selected: QuotationItem[],
    unselectedKeys: string[],
  ) => { added: number; removed: number };
  resetQuotationItems: () => void;
  addTechSpec: (payload: { index: number }) => void;
  updateTechSpec: (payload: { index: number; specIndex: number; value: any }) => void;
  /** The user has finished typing this line. */
  finishTechSpec: (payload: { index: number; specIndex: number }) => void;
  removeTechSpec: (payload: { index: number; specIndex: number }) => void;
  setTechSpecs: (payload: { index: number; specs: any[] }) => void;
}

export const useQuotationItemStore = create<QuotationItemStore>((set, get) => ({
  quotationItem: [],

  addQuotationItem: (newItemPayload) =>
    set((state) => {
      const item: QuotationItem = newItemPayload
        ? ({ ...newItemPayload } as QuotationItem)
        : {
            item: "",
            unit: "Sqkm",
            area: "",
            price: 0,
            amount: 0,
            cloud_cover: 10,
            angle: "",
            date: "",
            geometricprocessing: "",
            spectralbands: "",
            task_type: "",
            techSpecs: buildTechSpecs(""),
          };

      item.amount = calculateAmount(item.area, item.price);
      if (!item.techSpecs) {
        item.techSpecs = buildTechSpecs(item.item || "");
      }

      return { quotationItem: [...state.quotationItem, item] };
    }),

  updateQuotationItem: ({ index, field, value }) =>
    set((state) => {
      if (!state.quotationItem[index]) return state;

      const updatedList = [...state.quotationItem];
      const updatedItem =
        field === "item"
          ? renameProduct(updatedList[index], value)
          : { ...updatedList[index], [field]: value };

      if (field === "area" || field === "price") {
        updatedItem.amount = calculateAmount(updatedItem.area, updatedItem.price);
      }
      if (isDropdownField(field)) {
        // Only the line of this dropdown: the user can have typed or deleted the other lines
        updatedItem.techSpecs = setDropdownSpec(
          updatedItem.techSpecs,
          field,
          dropdownText(updatedItem.item, field, value),
        );
      }

      updatedList[index] = updatedItem;
      return { quotationItem: updatedList };
    }),

  changeAllItems: (change) =>
    set((state) => ({ quotationItem: state.quotationItem.map((item) => change(item)) })),

  removeQuotationItem: (index) =>
    set((state) => ({
      quotationItem: state.quotationItem.filter((_, i) => i !== index),
    })),

  setQuotationItems: (items) =>
    set(() => ({
      quotationItem: (items || []).map((item) => ({
        ...item,
        techSpecs: buildTechSpecs(item.item || ""),
      })),
    })),

  syncArchiveItems: (selected, unselectedKeys) => {
    const before = get().quotationItem;
    const selectedKeys = new Set(selected.map((item) => item.archiveKey));
    const kept = before.filter(
      (row) => selectedKeys.has(row.archiveKey) || !unselectedKeys.includes(row.archiveKey ?? ""),
    );
    const keptKeys = new Set(kept.map((row) => row.archiveKey));
    const added = selected
      .filter((item) => !item.archiveKey || !keptKeys.has(item.archiveKey))
      .map((item) => ({ ...item, techSpecs: buildTechSpecs(item.item || "") }));

    set({ quotationItem: [...kept, ...added] });
    return { added: added.length, removed: before.length - kept.length };
  },

  resetQuotationItems: () => set({ quotationItem: [] }),

  addTechSpec: ({ index }) =>
    set((state) => {
      if (!state.quotationItem[index]) return state;
      const updatedList = [...state.quotationItem];
      const item = { ...updatedList[index] };
      item.techSpecs = [...(item.techSpecs || []), ""];
      updatedList[index] = item;
      return { quotationItem: updatedList };
    }),

  updateTechSpec: ({ index, specIndex, value }) =>
    set((state) => {
      const item = state.quotationItem[index];
      if (!item || !item.techSpecs) return state;

      const updatedList = [...state.quotationItem];
      const updatedItem = { ...updatedList[index] };
      const updatedSpecs = [...(updatedItem.techSpecs || [])];
      updatedSpecs[specIndex] = value;
      updatedItem.techSpecs = updatedSpecs;
      updatedList[index] = updatedItem;

      return { quotationItem: updatedList };
    }),

  finishTechSpec: ({ index, specIndex }) =>
    set((state) => ({
      quotationItem: state.quotationItem.map((item, i) =>
        i === index ? followTypedSpec(item, specIndex) : item,
      ),
    })),

  removeTechSpec: ({ index, specIndex }) =>
    set((state) => {
      const item = state.quotationItem[index];
      if (!item || !item.techSpecs) return state;

      const updatedList = [...state.quotationItem];
      const updatedItem = { ...updatedList[index] };
      updatedItem.techSpecs = (updatedItem.techSpecs || []).filter((_, i) => i !== specIndex);
      updatedList[index] = updatedItem;

      return { quotationItem: updatedList };
    }),

  setTechSpecs: ({ index, specs }) =>
    set((state) => {
      if (!state.quotationItem[index]) return state;

      const updatedList = [...state.quotationItem];
      updatedList[index] = {
        ...updatedList[index],
        techSpecs: specs,
      };

      return { quotationItem: updatedList };
    }),
}));
