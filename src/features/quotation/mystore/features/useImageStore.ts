import { create } from "zustand";

// Images are kept in memory only, like the rest of the quotation, so a refresh or logout clears
// them together. Older versions saved them in the browser: remove what is still there.
try {
  localStorage.removeItem("initialImages");
} catch {
  // storage unavailable
}

const normalizeImage = (img: any = {}) => ({
  /** Set on the picture of an archive product: the product it belongs to. */
  archiveKey: img.archiveKey || undefined,
  file: img.file || null,
  dataUrl: img.dataUrl || null,
  caption: img.caption || "Map Screenshot",
  supportingfiles: Array.isArray(img.supportingfiles) ? img.supportingfiles : [],
});

interface ImageStore {
  images: any[];
  /** Products whose picture the user deleted. "Add Quotation Item" does not take it again. */
  deletedPictures: string[];
  addImage: (imgPayload: any) => void;
  setImages: (images: any[]) => void;
  clearImages: () => void;
  attachFileToImage: (payload: { index: number; file: any; fileType: string }) => void;
  detachFileFromImage: (payload: { index: number; fileType: string }) => void;
  updateCaption: (payload: { index: number; caption: string }) => void;
  removeImage: (index: number) => void;
  /** Removes the picture of a product, with its KML, HTML and image files. */
  removeProductImage: (archiveKey: string) => void;
  /** The user deleted the picture, and the product stays in the quotation. */
  rememberDeletedPicture: (archiveKey: string) => void;
  /** A product that is not in the quotation any more gets a new picture when it is added again. */
  forgetDeletedPictures: (archiveKeysInQuotation: string[]) => void;
}

export const useImageStore = create<ImageStore>((set) => ({
  images: [],
  deletedPictures: [],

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
      return { images: [], deletedPictures: [] };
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

  removeProductImage: (archiveKey) =>
    set((state) => ({ images: state.images.filter((img) => img.archiveKey !== archiveKey) })),

  rememberDeletedPicture: (archiveKey) =>
    set((state) => ({ deletedPictures: [...state.deletedPictures, archiveKey] })),

  forgetDeletedPictures: (archiveKeysInQuotation) =>
    set((state) => ({
      deletedPictures: state.deletedPictures.filter((key) => archiveKeysInQuotation.includes(key)),
    })),

  removeImage: (index) =>
    set((state) => {
      const newImages = state.images.filter((_, i) => i !== index);
      return { images: newImages };
    }),
}));
