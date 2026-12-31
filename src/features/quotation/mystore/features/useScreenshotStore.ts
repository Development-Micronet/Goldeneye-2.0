import { create } from "zustand";

interface ScreenshotStore {
  base64: string | null;
  timestamp: number | null;
  loading: boolean;
  error: any;
  captureScreenshot: () => Promise<{
    meta: { requestStatus: "fulfilled" | "rejected" };
    payload?: { base64: string; timestamp: number };
    /** The user clicked Cancel in the browser's "see this tab?" question */
    cancelled?: boolean;
  }>;
  clearScreenshot: () => void;
}

export class ScreenshotCancelled extends Error {}

/** The map as a picture. Null when a server on the map does not let its images be read. */
export const readMapCanvas = (scale = 1): HTMLCanvasElement | null => {
  try {
    const viewport =
      document.querySelector(".ol-viewport") ||
      document.querySelector("#map") ||
      document.querySelector(".map-container");

    if (!viewport) return null;

    const canvases = Array.from(viewport.querySelectorAll("canvas")) as HTMLCanvasElement[];

    if (!canvases || canvases.length === 0) return null;

    const viewportRect = viewport.getBoundingClientRect();
    const width = viewportRect.width || viewport.clientWidth || 1200;
    const height = viewportRect.height || viewport.clientHeight || 800;

    const compositeCanvas = document.createElement("canvas");
    compositeCanvas.width = Math.round(width * scale);
    compositeCanvas.height = Math.round(height * scale);
    const ctx = compositeCanvas.getContext("2d");
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    let drawnCount = 0;
    canvases.forEach((canvas) => {
      if (canvas.width > 0 && canvas.height > 0) {
        const opacity = canvas.style.opacity ? parseFloat(canvas.style.opacity) : 1;
        ctx.globalAlpha = isNaN(opacity) ? 1 : opacity;

        const rect = canvas.getBoundingClientRect();
        const x = rect.left - viewportRect.left;
        const y = rect.top - viewportRect.top;

        ctx.drawImage(canvas, x, y, rect.width, rect.height);
        drawnCount++;
      }
    });

    ctx.globalAlpha = 1;

    if (drawnCount === 0) return null;

    ctx.getImageData(0, 0, 1, 1); // fails when the map cannot be read
    return compositeCanvas;
  } catch (e: any) {
    if (e?.name === "SecurityError") {
      console.warn(
        "Direct map canvas capture tainted by CORS tiles, switching to display media capture fallback.",
      );
    } else {
      console.error("Direct map canvas capture error:", e);
    }
    return null;
  }
};

/** Asks the user to share this tab. Null when the browser cannot do it. */
export const openTabStream = async (): Promise<MediaStream | null> => {
  try {
    return await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: "browser",
        cursor: "never",
        width: { ideal: window.screen.width },
        height: { ideal: window.screen.height },
      },
      audio: false,
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      surfaceSwitching: "exclude", // no change to another tab while pictures are taken
    } as any);
  } catch (e: any) {
    // The same error is also given when the computer blocks screen capture: that is not a Cancel
    if (e?.name === "NotAllowedError" && !/system|policy/i.test(e.message)) {
      throw new ScreenshotCancelled();
    }
    console.error("DisplayMedia capture fallback error:", e);
    return null;
  }
};

const playStream = async (stream: MediaStream) => {
  const video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;

  await new Promise((resolve, reject) => {
    video.onloadedmetadata = () => video.play().then(resolve).catch(reject);
    video.onerror = reject;
    // A tab that is not drawn, or sharing that has ended, never gives a picture
    setTimeout(() => reject(new Error("The shared tab gives no picture")), 5000);
  });
  return video;
};

const frameOf = (video: HTMLVideoElement) => {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d", { willReadFrequently: true })?.drawImage(video, 0, 0);
  return canvas;
};

const MARKER_SIZE = 24;

/**
 * One picture of the whole page from a shared tab, without messages and the elements marked with
 * data-hide-in-picture. Null when something else than this tab is shared, so a picture of another
 * tab or window is never used.
 */
export const grabTabFrame = async (stream: MediaStream): Promise<HTMLCanvasElement | null> => {
  // opacity, not display: the element still covers the page, so nothing below gets a hover style
  const hidden = document.createElement("style");
  hidden.textContent =
    "[data-hide-in-picture],.Toastify{opacity:0!important;transition:none!important}";
  const marker = document.createElement("div");
  marker.style.cssText =
    `position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;` +
    `width:${MARKER_SIZE}px;height:${MARKER_SIZE}px;background:rgb(255,0,255)`;

  try {
    const video = await playStream(stream);
    const surface = stream.getVideoTracks()[0]?.getSettings().displaySurface;
    if (surface && surface !== "browser") return null; // a window or the whole screen
    let frame = frameOf(video);

    const hasMarker = () => {
      const middle = Math.round((MARKER_SIZE / 2) * (frame.width / window.innerWidth));
      const pixel = frame.getContext("2d")?.getImageData(middle, middle, 1, 1).data;
      return Boolean(pixel && pixel[0] > 180 && pixel[1] < 80 && pixel[2] > 180);
    };
    const waitForMarker = async (shown: boolean) => {
      const end = Date.now() + 4000;
      do {
        await new Promise((resolve) => setTimeout(resolve, 100));
        frame = frameOf(video);
      } while (hasMarker() !== shown && Date.now() < end);
      return hasMarker() === shown;
    };

    document.head.append(hidden);
    // A mark in the corner of this page must come and go in the video. Then it is this tab, and
    // the picture is up to date (the shared video is a little late).
    document.body.append(marker);
    if (!(await waitForMarker(true))) return null;
    marker.remove();
    return (await waitForMarker(false)) ? frame : null;
  } catch (e) {
    console.error("Tab picture failed:", e);
    return null;
  } finally {
    marker.remove();
    hidden.remove();
  }
};

const captureWithDisplayMedia = async (): Promise<string | null> => {
  const stream = await openTabStream();
  if (!stream) return null;
  try {
    return (await grabTabFrame(stream))?.toDataURL("image/png") ?? null;
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
};

export const useScreenshotStore = create<ScreenshotStore>((set) => ({
  base64: null,
  timestamp: null,
  loading: false,
  error: null,

  clearScreenshot: () => set({ base64: null, timestamp: null, error: null }),

  captureScreenshot: async () => {
    set({ loading: true, error: null });
    try {
      // 1. Try silent direct OpenLayers map canvas export with exact bounding rect positioning
      let base64 = readMapCanvas()?.toDataURL("image/png") ?? null;

      // 2. Fallback to DisplayMedia stream if map canvas capture returns empty/invalid
      if (!base64 || base64.length < 1000) {
        base64 = await captureWithDisplayMedia();
      }

      if (!base64) {
        set({ loading: false, error: "Failed to capture screenshot" });
        return { meta: { requestStatus: "rejected" } };
      }

      const payload = { base64, timestamp: Date.now() };
      set({ base64, timestamp: payload.timestamp, loading: false, error: null });
      return { meta: { requestStatus: "fulfilled" }, payload };
    } catch (err: any) {
      if (err instanceof ScreenshotCancelled) {
        set({ loading: false });
        return { meta: { requestStatus: "rejected" }, cancelled: true };
      }
      console.error("Screenshot capture error:", err);
      set({ loading: false, error: err?.message || "Screenshot failed" });
      return { meta: { requestStatus: "rejected" } };
    }
  },
}));
