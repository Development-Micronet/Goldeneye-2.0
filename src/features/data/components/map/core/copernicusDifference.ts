import type { CopernicusDifferenceResult } from "../../../hooks/useCopernicusStore";

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith("blob:") && !url.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load comparison image for diff analysis."));
    img.src = url;
  });
}

/**
 * Pure RGBA pixel diff algorithm (also directly unit-testable without DOM image loading).
 * Highlights changed pixels in a yellow -> orange -> red heatmap while keeping unchanged
 * areas transparent so the underlying imagery remains visible.
 */
export function computeRgbaDifferenceBuffer(
  dataA: Uint8ClampedArray,
  dataB: Uint8ClampedArray,
  out: Uint8ClampedArray,
  thresholdRatio = 0.08,
): { changedPercent: number; meanDiffPercent: number } {
  const pixelCount = Math.floor(Math.min(dataA.length, dataB.length, out.length) / 4);
  if (pixelCount === 0) {
    return { changedPercent: 0, meanDiffPercent: 0 };
  }

  let changedCount = 0;
  let validPixelCount = 0;
  let totalDiff = 0;

  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const aA = dataA[offset + 3];
    const aB = dataB[offset + 3];

    if (aA === 0 && aB === 0) {
      out[offset] = 0;
      out[offset + 1] = 0;
      out[offset + 2] = 0;
      out[offset + 3] = 0;
      continue;
    }

    validPixelCount++;
    const dr = Math.abs(dataA[offset] - dataB[offset]);
    const dg = Math.abs(dataA[offset + 1] - dataB[offset + 1]);
    const db = Math.abs(dataA[offset + 2] - dataB[offset + 2]);
    const norm = (dr + dg + db) / (3 * 255);
    totalDiff += norm;

    if (norm >= thresholdRatio) {
      changedCount++;
      // Ramp from amber/yellow (moderate diff) to crimson/red (high diff)
      const intensity = Math.min(1, (norm - thresholdRatio) / (1 - thresholdRatio));
      out[offset] = 255;
      out[offset + 1] = Math.round(215 * (1 - intensity));
      out[offset + 2] = Math.round(40 * (1 - intensity));
      out[offset + 3] = Math.round(135 + 105 * intensity);
    } else {
      // Unchanged pixels remain faint/transparent so map shows beneath
      out[offset] = 0;
      out[offset + 1] = 0;
      out[offset + 2] = 0;
      out[offset + 3] = 0;
    }
  }

  if (validPixelCount === 0) {
    return { changedPercent: 0, meanDiffPercent: 0 };
  }

  return {
    changedPercent: Number(((changedCount / validPixelCount) * 100).toFixed(1)),
    meanDiffPercent: Number(((totalDiff / validPixelCount) * 100).toFixed(1)),
  };
}

/**
 * Computes a change-detection overlay PNG blob URL comparing two aligned imagery URLs.
 */
export async function computeCopernicusImageDifference(
  urlA: string,
  urlB: string,
): Promise<CopernicusDifferenceResult> {
  const [imgA, imgB] = await Promise.all([loadImageElement(urlA), loadImageElement(urlB)]);

  const width = Math.min(1024, Math.max(imgA.naturalWidth || 512, imgB.naturalWidth || 512));
  const height = Math.min(1024, Math.max(imgA.naturalHeight || 512, imgB.naturalHeight || 512));

  const canvasA = document.createElement("canvas");
  const canvasB = document.createElement("canvas");
  const canvasOut = document.createElement("canvas");
  canvasA.width = canvasB.width = canvasOut.width = width;
  canvasA.height = canvasB.height = canvasOut.height = height;

  const ctxA = canvasA.getContext("2d");
  const ctxB = canvasB.getContext("2d");
  const ctxOut = canvasOut.getContext("2d");

  if (!ctxA || !ctxB || !ctxOut) {
    throw new Error("Canvas 2D context is unavailable for difference analysis.");
  }

  ctxA.drawImage(imgA, 0, 0, width, height);
  ctxB.drawImage(imgB, 0, 0, width, height);

  const imgDataA = ctxA.getImageData(0, 0, width, height);
  const imgDataB = ctxB.getImageData(0, 0, width, height);
  const outImageData = ctxOut.createImageData(width, height);

  const stats = computeRgbaDifferenceBuffer(imgDataA.data, imgDataB.data, outImageData.data);
  ctxOut.putImageData(outImageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvasOut.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Failed to encode difference overlay image."));
    }, "image/png");
  });

  return {
    url: URL.createObjectURL(blob),
    isObjectUrl: true,
    changedPercent: stats.changedPercent,
    meanDiffPercent: stats.meanDiffPercent,
  };
}
