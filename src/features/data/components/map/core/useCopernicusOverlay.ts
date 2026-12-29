import { useEffect, useRef } from "react";
import ImageLayer from "ol/layer/Image";
import ImageStatic from "ol/source/ImageStatic";
import {
  useCopernicusStore,
  type CopernicusCompareItem,
} from "../../../hooks/useCopernicusStore";
import { computeCopernicusImageDifference } from "./copernicusDifference";

function getSplitClippedExtent(
  bbox: [number, number, number, number],
  splitRange: [number, number],
): [number, number, number, number] {
  const [lonMin, latMin, lonMax, latMax] = bbox;
  const minPct = Math.max(0, Math.min(100, splitRange[0]));
  const maxPct = Math.max(minPct, Math.min(100, splitRange[1]));
  const span = lonMax - lonMin;
  return [
    lonMin + (span * minPct) / 100,
    latMin,
    lonMin + (span * maxPct) / 100,
    latMax,
  ];
}

function applyCompareLayerState(
  layer: ImageLayer<ImageStatic>,
  item: CopernicusCompareItem,
  index: number,
  totalCount: number,
  compareEffect: "split" | "opacity" | "difference",
) {
  layer.setZIndex(1000 + (totalCount - index));

  if (compareEffect === "difference") {
    layer.setExtent(item.bbox);
    layer.setOpacity(index === 0 ? 0.55 : 0);
    layer.setVisible(index === 0 && item.visible);
    return;
  }

  if (compareEffect === "split") {
    const [minPct, maxPct] = item.splitRange;
    const hasWidth = maxPct > minPct;
    layer.setOpacity(1);
    layer.setVisible(item.visible && hasWidth);
    layer.setExtent(
      hasWidth ? getSplitClippedExtent(item.bbox, item.splitRange) : item.bbox,
    );
    return;
  }

  // "opacity" mode
  layer.setExtent(item.bbox);
  layer.setOpacity(item.opacity);
  layer.setVisible(item.visible);
}

/**
 * Renders Copernicus Analytics map overlays in EPSG:4326:
 * - Single-layer preview (`previewOverlay`) when not in compare mode
 * - Multi-date comparison (`compareItems`) using native OpenLayers extent clipping
 *   for smooth per-image min-max Split transitions, Opacity blend, and Difference heatmap
 */
export const useCopernicusOverlay = (mapState: any) => {
  const previewOverlay = useCopernicusStore((state) => state.previewOverlay);
  const compareActive = useCopernicusStore((state) => state.compareActive);
  const compareItems = useCopernicusStore((state) => state.compareItems);
  const compareEffect = useCopernicusStore((state) => state.compareEffect);
  const compareFocusNonce = useCopernicusStore((state) => state.compareFocusNonce);
  const differenceResult = useCopernicusStore((state) => state.differenceResult);
  const setDifferenceResult = useCopernicusStore((state) => state.setDifferenceResult);

  const singleLayerRef = useRef<ImageLayer<ImageStatic> | null>(null);
  const compareLayerRefs = useRef<Map<string, ImageLayer<ImageStatic>>>(new Map());
  const diffLayerRef = useRef<ImageLayer<ImageStatic> | null>(null);
  const lastPreviewNonceRef = useRef<number | null>(null);
  const lastCompareFocusNonceRef = useRef<number | null>(null);

  // Compute pixel-difference heatmap whenever Effect === "difference" and >= 2 images exist
  useEffect(() => {
    if (!compareActive || compareEffect !== "difference" || compareItems.length < 2) {
      return;
    }

    let cancelled = false;
    const itemA = compareItems[0];
    const itemB = compareItems[1];

    computeCopernicusImageDifference(itemA.url, itemB.url)
      .then((res) => {
        if (!cancelled) {
          setDifferenceResult(res);
        } else if (res.isObjectUrl) {
          URL.revokeObjectURL(res.url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDifferenceResult(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    compareActive,
    compareEffect,
    compareItems[0]?.url,
    compareItems[1]?.url,
    setDifferenceResult,
  ]);

  // Single preview layer (active when not comparing)
  useEffect(() => {
    const map = mapState;
    if (!map) return;

    if (singleLayerRef.current) {
      map.removeLayer(singleLayerRef.current);
      singleLayerRef.current = null;
    }

    if (compareActive || !previewOverlay) return;

    const imageSource = new ImageStatic({
      url: previewOverlay.url,
      imageExtent: previewOverlay.bbox,
      projection: "EPSG:4326",
      crossOrigin: "anonymous",
    });

    const layer = new ImageLayer({
      source: imageSource,
      opacity: previewOverlay.opacity,
      visible: previewOverlay.visible,
      zIndex: 998,
    });

    map.addLayer(layer);
    singleLayerRef.current = layer;

    if (lastPreviewNonceRef.current !== previewOverlay.nonce) {
      lastPreviewNonceRef.current = previewOverlay.nonce;
      try {
        map.getView().fit(previewOverlay.bbox, {
          padding: [60, 60, 60, 60],
          duration: 500,
          maxZoom: 15,
        });
      } catch {
        // ignore invalid bbox fit
      }
    }

    return () => {
      if (singleLayerRef.current) {
        map.removeLayer(singleLayerRef.current);
        singleLayerRef.current = null;
      }
    };
  }, [mapState, compareActive, previewOverlay?.url, previewOverlay?.bbox, previewOverlay?.nonce]);

  useEffect(() => {
    if (!singleLayerRef.current || !previewOverlay) return;
    singleLayerRef.current.setOpacity(previewOverlay.opacity);
    singleLayerRef.current.setVisible(previewOverlay.visible);
  }, [previewOverlay?.opacity, previewOverlay?.visible]);

  // Mount/unmount compare ImageLayers only when item URLs, bboxes, order, or mode change
  const compareSignature = compareItems
    .map((it) => `${it.uid}:${it.url}:${it.bbox.join(",")}`)
    .join("|");

  useEffect(() => {
    const map = mapState;
    if (!map) return;

    compareLayerRefs.current.forEach((layer) => map.removeLayer(layer));
    compareLayerRefs.current.clear();

    if (diffLayerRef.current) {
      map.removeLayer(diffLayerRef.current);
      diffLayerRef.current = null;
    }

    if (!compareActive || compareItems.length === 0) return;

    compareItems.forEach((item, index) => {
      const imageSource = new ImageStatic({
        url: item.url,
        imageExtent: item.bbox,
        projection: "EPSG:4326",
        crossOrigin: "anonymous",
      });

      const layer = new ImageLayer({
        source: imageSource,
        zIndex: 1000 + (compareItems.length - index),
      });

      applyCompareLayerState(layer, item, index, compareItems.length, compareEffect);
      map.addLayer(layer);
      compareLayerRefs.current.set(item.uid, layer);
    });

    if (compareEffect === "difference" && differenceResult && compareItems[0]?.bbox) {
      const diffSource = new ImageStatic({
        url: differenceResult.url,
        imageExtent: compareItems[0].bbox,
        projection: "EPSG:4326",
        crossOrigin: "anonymous",
      });
      const diffLayer = new ImageLayer({
        source: diffSource,
        opacity: 0.95,
        visible: true,
        zIndex: 1020,
      });
      map.addLayer(diffLayer);
      diffLayerRef.current = diffLayer;
    }

    return () => {
      compareLayerRefs.current.forEach((layer) => map.removeLayer(layer));
      compareLayerRefs.current.clear();
      if (diffLayerRef.current) {
        map.removeLayer(diffLayerRef.current);
        diffLayerRef.current = null;
      }
    };
  }, [mapState, compareActive, compareEffect, compareSignature, differenceResult?.url]);

  // Smoothly sync splitRange, opacity, and visibility without recreating ImageLayers
  useEffect(() => {
    if (!mapState || !compareActive) return;

    compareItems.forEach((item, index) => {
      const layer = compareLayerRefs.current.get(item.uid);
      if (!layer) return;
      applyCompareLayerState(layer, item, index, compareItems.length, compareEffect);
    });

    const rafId = requestAnimationFrame(() => {
      mapState.render();
    });
    return () => cancelAnimationFrame(rafId);
  }, [mapState, compareActive, compareEffect, compareItems]);

  // Focus map on compare AOI extent when items are added or crosshair clicked
  useEffect(() => {
    if (!mapState || !compareActive || compareItems.length === 0) return;
    if (lastCompareFocusNonceRef.current === compareFocusNonce) return;
    lastCompareFocusNonceRef.current = compareFocusNonce;
    const targetBbox = compareItems[0]?.bbox;
    if (!targetBbox) return;
    try {
      mapState.getView().fit(targetBbox, {
        padding: [60, 60, 60, 60],
        duration: 500,
        maxZoom: 15,
      });
    } catch {
      // ignore invalid bbox fit
    }
  }, [mapState, compareActive, compareFocusNonce, compareItems]);
};
