import { create } from "zustand";

/** Dedicated sidebar sheet index for Sentinel-only Copernicus Analytics (no right-dock icon). */
export const COPERNICUS_SIDEBAR_INDEX = 8;

interface MapSidebarStore {
  activeIndex: number | null;
  setActiveIndex: (index: number | null) => void;
  openArchive: () => void;
  openTasking: () => void;
  openCopernicus: () => void;
  toggleArchive: () => void;
  toggleTasking: () => void;
  toggleCopernicus: () => void;
  closeSidebar: () => void;
}

export const useMapSidebarStore = create<MapSidebarStore>((set) => ({
  activeIndex: null,
  setActiveIndex: (index) => set({ activeIndex: index }),
  openArchive: () => set({ activeIndex: 0 }),
  openTasking: () => set({ activeIndex: 1 }),
  openCopernicus: () => set({ activeIndex: COPERNICUS_SIDEBAR_INDEX }),
  toggleArchive: () =>
    set((state) => ({
      activeIndex: state.activeIndex === 0 ? null : 0,
    })),
  toggleTasking: () =>
    set((state) => ({
      activeIndex: state.activeIndex === 1 ? null : 1,
    })),
  toggleCopernicus: () =>
    set((state) => ({
      activeIndex:
        state.activeIndex === COPERNICUS_SIDEBAR_INDEX ? null : COPERNICUS_SIDEBAR_INDEX,
    })),
  closeSidebar: () => set({ activeIndex: null }),
}));
