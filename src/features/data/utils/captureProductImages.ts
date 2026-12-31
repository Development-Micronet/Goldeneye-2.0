import GeoJSON from "ol/format/GeoJSON";
import { unByKey } from "ol/Observable";
import type { EventsKey } from "ol/events";
import type OlMap from "ol/Map";
import type { Extent } from "ol/extent";
import {
  ScreenshotCancelled,
  grabTabFrame,
  openTabStream,
  readMapCanvas,
} from "../../quotation/mystore/features/useScreenshotStore";
import {
  useArchiveProductStore,
  type SelectedArchiveProduct,
} from "../components/sidebar/store/useArchiveProductStore";
import { useArchiveHoverStore } from "../hooks/useArchiveHoverStore";
import { useSelectedAOIStore } from "../hooks/useSelectedAOIStore";
import useZoomStore from "../hooks/useZoomStore";
import { useLayersStore } from "../../../store/useLayersStore";
import { createHTMLFile, createKMLFile } from "../../../utils/Exportfunction";
import { linkToFile } from "../../../utils/exportUtils";
import { aoiPolygonOf } from "./aoiGeometry";

/** Big images can need a long time. The user can always press Cancel. */
const LOAD_TIMEOUT = 90_000;
/** Give up when nothing more was loaded for this long. */
const STALL_TIMEOUT = 45_000;
const RETRIES = 2;
const KML_TIMEOUT = 30_000;
const MAX_ZOOM = 18;

interface Attachment {
  file: File;
  fileType: "jpg" | "kml" | "html";
  name: string;
  url: string;
}

export interface ProductImage {
  archiveKey: string;
  dataUrl: string;
  caption: string;
  supportingfiles: Attachment[];
}

interface Options {
  signal: AbortSignal;
  onProgress: (current: number, total: number) => void;
}

interface Result {
  images: ProductImage[];
  /** Names of the products whose image could not be shown on the map. */
  failed: string[];
  /** Names of the products that have a picture but no KML or HTML file. */
  withoutFiles: string[];
  cancelled: boolean;
  /** The user shared another tab or a window: nothing was captured. */
  wrongTab?: boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Aborts on Cancel, or after some time. (AbortSignal.any is not in Chrome before 116.) */
const cancelOrTimeout = (cancel: AbortSignal, ms: number): AbortSignal => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (cancel.aborted) abort();
  cancel.addEventListener("abort", abort);
  setTimeout(abort, ms);
  return controller.signal;
};

const captionOf = (product: SelectedArchiveProduct) => {
  const name = `${product.name || "Product"}${product.resolution ? `-${product.resolution}m` : ""}`;
  const date = new Date(product.acquisitionDate || product.date);
  if (isNaN(date.getTime())) return name;
  return `${name} - ${date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`;
};

const extentOf = (product: SelectedArchiveProduct): Extent | null => {
  try {
    const extent = new GeoJSON().readGeometry(product.geometry).getExtent();
    return extent.every(Number.isFinite) ? extent : null;
  } catch {
    return null;
  }
};

/**
 * Loads the image again in a way that lets the map be saved: the list has loaded it in a way that
 * cannot be read. Only needed when the tab is not shared.
 */
const refreshImage = (url: string, signal: AbortSignal) =>
  fetch(url, { cache: "reload", signal: cancelOrTimeout(signal, LOAD_TIMEOUT) }).catch(() => null);

const productLayers = (map: OlMap) =>
  map
    .getLayers()
    .getArray()
    .filter((layer) => layer.get("productId"));

const GRID = 20;
const MARGIN = 20;

/** Space around the biggest part of the map that no menu or panel covers: top, right, bottom, left. */
const freeMapPadding = (map: OlMap): number[] => {
  const viewport = map.getViewport();
  const box = viewport.getBoundingClientRect();
  const columns = Math.floor(box.width / GRID);
  const rows = Math.floor(box.height / GRID);
  const isFree = (column: number, row: number) => {
    const top = document
      .elementsFromPoint(box.left + (column + 0.5) * GRID, box.top + (row + 0.5) * GRID)
      .find((el) => !el.closest("[data-hide-in-picture],.Toastify"));
    return Boolean(top && viewport.contains(top));
  };

  // Free squares above each square, then the biggest rectangle that ends in each row
  const heights = new Array(columns).fill(0);
  let best = { area: 0, padding: [40, 40, 40, 40] };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      heights[column] = isFree(column, row) ? heights[column] + 1 : 0;
    }
    for (let left = 0; left < columns; left++) {
      let height = Infinity;
      for (let right = left; right < columns && heights[right] > 0; right++) {
        height = Math.min(height, heights[right]);
        const width = right - left + 1;
        if (width < 8 || height < 8 || width * height <= best.area) continue;
        best = {
          area: width * height,
          padding: [
            (row + 1 - height) * GRID + MARGIN,
            box.width - (right + 1) * GRID + MARGIN,
            box.height - (row + 1) * GRID + MARGIN,
            left * GRID + MARGIN,
          ],
        };
      }
    }
  }
  return best.padding;
};

/** Zooms so the whole area is in the picture. */
const zoomTo = async (map: OlMap, extent: Extent, padding: number[]) => {
  const view = map.getView();
  view.cancelAnimations();
  const fit = () => view.fit(extent, { padding, maxZoom: MAX_ZOOM, duration: 0 });
  // The map page rounds the zoom to a whole number when it changes, which would cut the image.
  // The second fit has the same rounded zoom, so it stays as it is.
  fit();
  await sleep(60);
  fit();
};

const attach = (file: File, fileType: Attachment["fileType"]): Attachment => ({
  file,
  fileType,
  name: file.name,
  url: linkToFile(file),
});

const fileNameOf = (product: SelectedArchiveProduct) =>
  captionOf(product).replace(/[^\p{L}\p{N}.-]+/gu, "_");

const toImage = async (
  canvas: HTMLCanvasElement,
  product: SelectedArchiveProduct,
): Promise<ProductImage> => {
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], `${fileNameOf(product)}.jpg`, { type: "image/jpeg" });
  return {
    archiveKey: product.archiveKey,
    dataUrl,
    caption: captionOf(product),
    supportingfiles: [attach(file, "jpg")],
  };
};

/** The files of "Export KML" and "Export HTML" for one product. A file that fails is left out. */
const exportFilesOf = async (product: SelectedArchiveProduct, signal: AbortSignal) => {
  const { selectedAOIId } = useSelectedAOIStore.getState();
  const aoi = aoiPolygonOf(useLayersStore.getState().layers.find((l) => l.id === selectedAOIId));
  const items = [product];
  const name = fileNameOf(product);

  const [kml, html] = await Promise.allSettled([
    createKMLFile(
      {
        format: "kml",
        items,
        aoi,
        filename: `${name}.kml`,
        extraInfos: { exportedBy: "Archive System", provider: "Airbus" },
      },
      cancelOrTimeout(signal, KML_TIMEOUT),
    ),
    (async () => createHTMLFile({ items, filename: `${name}.html` }))(),
  ]);
  return {
    kml: kml.status === "fulfilled" ? kml.value : null,
    html: html.status === "fulfilled" ? html.value : null,
  };
};

/**
 * Takes one picture per product: shows only that product on the map, zooms to it, waits until it
 * is drawn, and takes a picture of the whole page. The KML and HTML of the product are added to it. Afterwards the map is as it was before.
 */
export async function captureProductImages(
  products: SelectedArchiveProduct[],
  { signal, onProgress }: Options,
): Promise<Result> {
  const images: ProductImage[] = [];
  const failed: string[] = [];
  const withoutFiles: string[] = [];
  const map = useSelectedAOIStore.getState().map;
  const nothing = { images: [], withoutFiles: [] };
  if (!map) return { ...nothing, failed: products.map(captionOf), cancelled: false };

  const view = map.getView();
  const before = {
    visible: useArchiveProductStore.getState().visibleProducts,
    center: view.getCenter(),
    resolution: view.getResolution(),
    zoom: useZoomStore.getState().zoom,
  };
  let stream: MediaStream | null = null;

  const stopIfCancelled = () => {
    const pageLeft = !map.getTargetElement()?.isConnected;
    const sharingStopped = stream?.getVideoTracks()[0]?.readyState === "ended";
    if (signal.aborted || pageLeft || sharingStopped) throw new ScreenshotCancelled();
  };
  const waitUntil = async (done: () => boolean, timeout: number) => {
    const end = Date.now() + timeout;
    while (!done()) {
      stopIfCancelled();
      if (Date.now() > end) return false;
      await sleep(50);
    }
    return true;
  };
  const showOnly = (visibleProducts: SelectedArchiveProduct[]) =>
    useArchiveProductStore.setState({
      visibleProducts,
      loadingProductIds: visibleProducts.map((p) => p.id),
    });
  const hideAll = async () => {
    showOnly([]);
    await waitUntil(() => productLayers(map).length === 0, 2_000);
    await sleep(30);
  };

  /** Counts the parts of a product image from the moment its layer is added to the map. */
  const watchImage = (productId: string) => {
    const pending = new Set<unknown>();
    const listeners: EventsKey[] = [];
    let source: any = null;
    let errors = 0;
    let lastActivity = Date.now();

    const watchSource = (layer: any) => {
      source = layer.getSource();
      pending.clear();
      errors = 0;
      (["tile", "image"] as const).forEach((kind) => {
        const on = (name: string, change: (part: unknown) => void) =>
          listeners.push(
            source.on(`${kind}${name}`, (event: any) => {
              change(event[kind]);
              lastActivity = Date.now();
            }),
          );
        on("loadstart", (part) => pending.add(part));
        on("loadend", (part) => pending.delete(part));
        on("loaderror", (part) => {
          pending.delete(part);
          errors++;
        });
      });
    };
    listeners.push(
      map.getLayers().on("add", ({ element: layer }) => {
        if (layer.get("productId") !== productId) return;
        watchSource(layer);
        listeners.push((layer as any).on("change:source", () => watchSource(layer)));
      }),
    );

    /** Waits until every part is on the map. False when a part never came. */
    const waitUntilFull = async () => {
      if (!source) return false;
      let errorsBefore = Infinity;
      for (let attempt = 0; attempt <= RETRIES; attempt++) {
        if (attempt > 0) {
          // Parts that failed are loaded again
          errors = 0;
          pending.clear();
          source.refresh();
        }
        lastActivity = Date.now();
        let complete = false;
        const key = map.once("rendercomplete", () => {
          complete = true;
        });
        map.render();
        try {
          while (!complete && Date.now() - lastActivity < STALL_TIMEOUT) {
            stopIfCancelled();
            await sleep(50);
          }
        } finally {
          unByKey(key);
        }
        if (!complete) return pending.size === 0; // only the background map is still loading
        // The same number again: these parts do not exist, such as outside the image
        if (errors === 0 || errors === errorsBefore) break;
        errorsBefore = errors;
      }
      await sleep(300); // new parts fade in
      return true;
    };
    return { waitUntilFull, stop: () => unByKey(listeners) };
  };

  const captureOne = async (product: SelectedArchiveProduct) => {
    const image = watchImage(product.id);
    try {
      return await takePicture(product, image.waitUntilFull);
    } finally {
      image.stop();
    }
  };

  const takePicture = async (
    product: SelectedArchiveProduct,
    waitUntilFull: () => Promise<boolean>,
  ) => {
    const extent = extentOf(product);
    if (!extent) return null;

    await hideAll(); // removes the image of the previous product
    if (!stream && product.imageUrl) {
      await refreshImage(product.imageUrl, signal);
      stopIfCancelled();
    }
    // The shared tab also shows the menus and panels, so the image must be next to them
    const padding = stream ? freeMapPadding(map) : [40, 40, 40, 40];
    await zoomTo(map, extent, padding);
    showOnly([product]);

    const layer = () => productLayers(map).find((l) => l.get("productId") === product.id);
    const isLoading = () => useArchiveProductStore.getState().isProductLoading(product.id);
    await waitUntil(() => Boolean(layer()) || !isLoading(), LOAD_TIMEOUT);
    if (!layer()) return null;

    await zoomTo(map, layer()!.get("fitExtent") ?? extent, padding);
    await waitUntil(() => Boolean(layer()?.get("imageState")), LOAD_TIMEOUT);
    const isFull = await waitUntilFull();
    if (!isFull || layer()?.get("imageState") !== "loaded") return null;

    const canvas = stream
      ? await grabTabFrame(stream)
      : readMapCanvas(Math.min(window.devicePixelRatio || 1, 2));
    stopIfCancelled();
    return canvas && toImage(canvas, product);
  };

  try {
    useArchiveHoverStore.getState().setHoveredProduct(null);
    onProgress(1, products.length);

    // Asked once, for all products. Without it (phones, and browsers that can only share a window)
    // the picture has only the map.
    if ("CaptureController" in window) stream = await openTabStream();
    if (stream) {
      const isThisTab = Boolean(await grabTabFrame(stream));
      stopIfCancelled();
      if (!isThisTab) return { ...nothing, failed: [], cancelled: false, wrongTab: true };
      await sleep(300); // the browser's sharing bar makes the page a bit smaller
    }

    for (const [i, product] of products.entries()) {
      stopIfCancelled();
      onProgress(i + 1, products.length);
      const [image, { kml, html }] = await Promise.all([
        captureOne(product),
        exportFilesOf(product, signal),
      ]);
      stopIfCancelled();
      if (!image) {
        failed.push(captionOf(product));
        continue;
      }
      if (kml) image.supportingfiles.push(attach(kml, "kml"));
      if (html) image.supportingfiles.push(attach(html, "html"));
      if (!kml || !html) withoutFiles.push(captionOf(product));
      images.push(image);
    }
    return { images, failed, withoutFiles, cancelled: false };
  } catch (e) {
    images.forEach((image) =>
      image.supportingfiles.forEach((attachment) => URL.revokeObjectURL(attachment.url)),
    );
    if (e instanceof ScreenshotCancelled) return { ...nothing, failed: [], cancelled: true };
    console.error("Product screenshots failed:", e);
    return { ...nothing, failed: products.map(captionOf), cancelled: false };
  } finally {
    (stream as MediaStream | null)?.getTracks().forEach((track) => track.stop());
    useArchiveProductStore.setState({ visibleProducts: before.visible, loadingProductIds: [] });
    if (map.getTargetElement()?.isConnected) {
      useZoomStore.getState().setZoom(before.zoom);
      await sleep(60);
      view.setCenter(before.center);
      view.setResolution(before.resolution);
    }
  }
}
