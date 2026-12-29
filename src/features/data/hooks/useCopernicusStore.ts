import { create } from "zustand";

export type CopernicusTab = "search" | "visualize" | "analytical" | "compare";

export interface CopernicusSelectedScene {
  id: string;
  name: string;
  collection: string;
  date: string;
  bbox?: [number, number, number, number];
  cloudCover?: number;
  thumbnailUrl?: string;
  availableLayers?: string[];
  availableBands?: string[];
  polarizations?: string[];
  autoPreviewNonce: number;
}

export interface CopernicusPreviewOverlay {
  url: string;
  isObjectUrl: boolean;
  bbox: [number, number, number, number];
  label: string;
  opacity: number;
  visible: boolean;
  nonce: number;
}

export type CopernicusCompareEffect = "split" | "opacity" | "difference";

export interface CopernicusCompareItem {
  uid: string;
  sceneId?: string;
  title: string;
  collection: string;
  layer: string;
  date: string;
  bbox: [number, number, number, number];
  url: string;
  isObjectUrl: boolean;
  splitRange: [number, number];
  opacity: number;
  visible: boolean;
}

export interface CopernicusDifferenceResult {
  url: string;
  isObjectUrl: boolean;
  changedPercent: number;
  meanDiffPercent: number;
}

interface CopernicusStore {
  activeTab: CopernicusTab;
  selectedScene: CopernicusSelectedScene | null;
  previewOverlay: CopernicusPreviewOverlay | null;
  compareItems: CopernicusCompareItem[];
  compareActive: boolean;
  compareEffect: CopernicusCompareEffect;
  splitPosition: number;
  compareFocusNonce: number;
  differenceResult: CopernicusDifferenceResult | null;

  setActiveTab: (tab: CopernicusTab) => void;
  openSceneVisualize: (
    scene: Omit<CopernicusSelectedScene, "autoPreviewNonce">,
  ) => void;
  clearSelectedScene: () => void;

  setPreviewOverlay: (
    overlay: Omit<CopernicusPreviewOverlay, "nonce" | "opacity" | "visible">,
  ) => void;
  setOverlayOpacity: (opacity: number) => void;
  toggleOverlayVisibility: () => void;
  clearPreviewOverlay: () => void;

  addCompareItem: (
    item: Omit<CopernicusCompareItem, "uid" | "splitRange" | "opacity" | "visible">,
  ) => void;
  setComparePair: (
    items: Array<Omit<CopernicusCompareItem, "uid" | "splitRange" | "opacity" | "visible">>,
  ) => void;
  removeCompareItem: (uid: string) => void;
  moveCompareItem: (uid: string, direction: "up" | "down") => void;
  swapCompareItems: () => void;
  clearCompareItems: () => void;
  setCompareActive: (active: boolean) => void;
  setCompareEffect: (effect: CopernicusCompareEffect) => void;
  setSplitPosition: (position: number) => void;
  setCompareItemSplitRange: (uid: string, range: [number, number]) => void;
  setCompareItemOpacity: (uid: string, opacity: number) => void;
  toggleCompareItemVisibility: (uid: string) => void;
  triggerCompareFocus: () => void;
  setDifferenceResult: (result: CopernicusDifferenceResult | null) => void;
  clearAllCopernicus: () => void;
}

const revokeIfObjectUrl = (url?: string, isObjectUrl?: boolean) => {
  if (isObjectUrl && url && url.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revoke errors
    }
  }
};

const createUid = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const useCopernicusStore = create<CopernicusStore>((set, get) => ({
  activeTab: "search",
  selectedScene: null,
  previewOverlay: null,
  compareItems: [],
  compareActive: false,
  compareEffect: "split",
  splitPosition: 50,
  compareFocusNonce: 0,
  differenceResult: null,

  setActiveTab: (tab) => set({ activeTab: tab }),

  openSceneVisualize: (scene) =>
    set((state) => ({
      activeTab: "visualize",
      selectedScene: {
        ...scene,
        autoPreviewNonce: (state.selectedScene?.autoPreviewNonce ?? 0) + 1,
      },
    })),

  clearSelectedScene: () => set({ selectedScene: null }),

  setPreviewOverlay: (overlay) => {
    const prev = get().previewOverlay;
    if (prev && prev.url !== overlay.url) {
      revokeIfObjectUrl(prev.url, prev.isObjectUrl);
    }
    set({
      compareActive: false,
      previewOverlay: {
        ...overlay,
        opacity: prev?.opacity ?? 0.9,
        visible: true,
        nonce: (prev?.nonce ?? 0) + 1,
      },
    });
  },

  setOverlayOpacity: (opacity) =>
    set((state) =>
      state.previewOverlay
        ? { previewOverlay: { ...state.previewOverlay, opacity } }
        : state,
    ),

  toggleOverlayVisibility: () =>
    set((state) =>
      state.previewOverlay
        ? {
            previewOverlay: {
              ...state.previewOverlay,
              visible: !state.previewOverlay.visible,
            },
          }
        : state,
    ),

  clearPreviewOverlay: () => {
    const prev = get().previewOverlay;
    revokeIfObjectUrl(prev?.url, prev?.isObjectUrl);
    set({ previewOverlay: null });
  },

  addCompareItem: (item) => {
    const prevItems = get().compareItems;
    // When adding the 2nd image, auto-split top image to [0, 50] if still full [0, 100] so both dates are visible immediately
    const adjustedPrev =
      prevItems.length === 1 &&
      prevItems[0].splitRange[0] === 0 &&
      prevItems[0].splitRange[1] === 100
        ? [{ ...prevItems[0], splitRange: [0, 50] as [number, number] }]
        : prevItems;

    const newItem: CopernicusCompareItem = {
      ...item,
      uid: createUid(),
      splitRange: [0, 100],
      opacity: prevItems.length === 0 ? 1 : 0.75,
      visible: true,
    };
    const nextItems = [...adjustedPrev, newItem];
    const prevDiff = get().differenceResult;
    if (prevDiff) revokeIfObjectUrl(prevDiff.url, prevDiff.isObjectUrl);
    set({
      compareItems: nextItems,
      compareActive: nextItems.length >= 1,
      compareFocusNonce: get().compareFocusNonce + 1,
      differenceResult: null,
    });
  },

  setComparePair: (items) => {
    const prevItems = get().compareItems;
    prevItems.forEach((it) => revokeIfObjectUrl(it.url, it.isObjectUrl));
    const prevDiff = get().differenceResult;
    if (prevDiff) revokeIfObjectUrl(prevDiff.url, prevDiff.isObjectUrl);

    const nextItems: CopernicusCompareItem[] = items.map((item, idx) => ({
      ...item,
      uid: createUid(),
      splitRange: idx === 0 && items.length >= 2 ? [0, 50] : [0, 100],
      opacity: idx === 0 ? 1 : 0.7,
      visible: true,
    }));

    set({
      compareItems: nextItems,
      compareActive: nextItems.length > 0,
      compareFocusNonce: get().compareFocusNonce + 1,
      differenceResult: null,
    });
  },

  removeCompareItem: (uid) => {
    const prevItems = get().compareItems;
    const target = prevItems.find((it) => it.uid === uid);
    if (target) revokeIfObjectUrl(target.url, target.isObjectUrl);
    const nextItems = prevItems.filter((it) => it.uid !== uid);
    const prevDiff = get().differenceResult;
    if (prevDiff) revokeIfObjectUrl(prevDiff.url, prevDiff.isObjectUrl);
    set({
      compareItems: nextItems,
      compareActive: nextItems.length > 0 ? get().compareActive : false,
      differenceResult: null,
    });
  },

  moveCompareItem: (uid, direction) =>
    set((state) => {
      const idx = state.compareItems.findIndex((it) => it.uid === uid);
      if (idx === -1) return state;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= state.compareItems.length) return state;
      const next = [...state.compareItems];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      return { compareItems: next, differenceResult: null };
    }),

  swapCompareItems: () =>
    set((state) => {
      if (state.compareItems.length < 2) return state;
      const next = [...state.compareItems];
      [next[0], next[1]] = [next[1], next[0]];
      return { compareItems: next, differenceResult: null };
    }),

  clearCompareItems: () => {
    const prevItems = get().compareItems;
    prevItems.forEach((it) => revokeIfObjectUrl(it.url, it.isObjectUrl));
    const prevDiff = get().differenceResult;
    if (prevDiff) revokeIfObjectUrl(prevDiff.url, prevDiff.isObjectUrl);
    set({
      compareItems: [],
      compareActive: false,
      differenceResult: null,
    });
  },

  setCompareActive: (active) => set({ compareActive: active }),

  setCompareEffect: (effect) => set({ compareEffect: effect }),

  setSplitPosition: (position) =>
    set({ splitPosition: Math.max(0, Math.min(100, position)) }),

  setCompareItemSplitRange: (uid, range) =>
    set((state) => {
      const clampedMin = Math.max(0, Math.min(100, range[0]));
      const clampedMax = Math.max(clampedMin, Math.min(100, range[1]));
      return {
        compareItems: state.compareItems.map((it) =>
          it.uid === uid
            ? { ...it, splitRange: [clampedMin, clampedMax] }
            : it,
        ),
      };
    }),

  setCompareItemOpacity: (uid, opacity) =>
    set((state) => ({
      compareItems: state.compareItems.map((it) =>
        it.uid === uid ? { ...it, opacity: Math.max(0, Math.min(1, opacity)) } : it,
      ),
    })),

  toggleCompareItemVisibility: (uid) =>
    set((state) => ({
      compareItems: state.compareItems.map((it) =>
        it.uid === uid ? { ...it, visible: !it.visible } : it,
      ),
    })),

  triggerCompareFocus: () =>
    set((state) => ({ compareFocusNonce: state.compareFocusNonce + 1 })),

  setDifferenceResult: (result) => {
    const prevDiff = get().differenceResult;
    if (prevDiff && prevDiff.url !== result?.url) {
      revokeIfObjectUrl(prevDiff.url, prevDiff.isObjectUrl);
    }
    set({ differenceResult: result });
  },

  clearAllCopernicus: () => {
    const { previewOverlay, compareItems, differenceResult } = get();
    revokeIfObjectUrl(previewOverlay?.url, previewOverlay?.isObjectUrl);
    compareItems.forEach((it) => revokeIfObjectUrl(it.url, it.isObjectUrl));
    revokeIfObjectUrl(differenceResult?.url, differenceResult?.isObjectUrl);
    set({
      activeTab: "search",
      selectedScene: null,
      previewOverlay: null,
      compareItems: [],
      compareActive: false,
      differenceResult: null,
    });
  },
}));
