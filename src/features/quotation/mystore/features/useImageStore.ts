import { create } from "zustand";

// Images are kept in memory only, like the rest of the quotation, so a refresh or logout clears
// them together. Older versions saved them in the browser: remove what is still there.
try {
  localStorage.removeItem("initialImages");
} catch {
  // storage unavailable
}

const normalizeImage = (img: any = {}) => ({
  file: img.file || null,
  dataUrl: img.dataUrl || null,
  caption: img.caption || "Map Screenshot",
  supportingfiles: Array.isArray(img.supportingfiles) ? img.supportingfiles : [],
});

interface ImageStore {
  images: any[];
  addImage: (imgPayload: any) => void;
  setImages: (images: any[]) => void;
  clearImages: () => void;
  attachFileToImage: (payload: { index: number; file: any; fileType: string }) => void;
  detachFileFromImage: (payload: { index: number; fileType: string }) => void;
  updateCaption: (payload: { index: number; caption: string }) => void;
  removeImage: (index: number) => void;
}

export const useImageStore = create<ImageStore>((set) => ({
  images: [],

  addImage: (imgPayload) =>
    set((state) => {
      const newImages = [...state.images, normalizeImage(imgPayload)];
      return { images: newImages };
    }),

  setImages: (images) =>
    set(() => {
      const newImages = (images || []).map(normalizeImage);
      return { images: newImages };
    }),

  clearImages: () =>
    set(() => {
      return { images: [] };
    }),

  attachFileToImage: ({ index, file, fileType }) =>
    set((state) => {
      const img = state.images[index];
      if (!img) return state;

      const existing = img.supportingfiles || [];
      const filtered = existing.filter((f: any) => f.fileType !== fileType);

      filtered.push({
        file,
        name: file.name || "unknown",
        fileType,
      });

      const newImages = [...state.images];
      newImages[index] = { ...img, supportingfiles: filtered };
      return { images: newImages };
    }),

  detachFileFromImage: ({ index, fileType }) =>
    set((state) => {
      const img = state.images[index];
      if (!img) return state;

      const updatedSupporting = (img.supportingfiles || []).filter(
        (f: any) => f.fileType !== fileType,
      );

      const newImages = [...state.images];
      newImages[index] = { ...img, supportingfiles: updatedSupporting };
      return { images: newImages };
    }),

  updateCaption: ({ index, caption }) =>
    set((state) => {
      if (!state.images[index]) return state;

      const newImages = [...state.images];
      newImages[index] = {
        ...newImages[index],
        caption: caption || "Map Screenshot",
      };
      return { images: newImages };
    }),

  removeImage: (index) =>
    set((state) => {
      const newImages = state.images.filter((_, i) => i !== index);
      return { images: newImages };
    }),
}));
