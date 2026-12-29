import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import * as turf from "@turf/turf";
import {
  Activity,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sliders,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-toastify";

import { useAuthStore } from "../../../../../store/useAuthStore";
import { useLayersStore } from "../../../../../store/useLayersStore";
import { useCopernicusStore, type CopernicusCompareEffect, type CopernicusTab } from "../../../hooks/useCopernicusStore";
import { useMapSidebarStore } from "../../../hooks/useMapSidebarStore";
import { useParameter } from "../../../hooks/useParameter";
import { DualRangeSlider } from "../component/DualRangeSlider";
import { useSelectedAOIStore } from "../../../hooks/useSelectedAOIStore";
import {
  collectionToSatellite,
  DEFAULT_COPERNICUS_OPTIONS,
  downloadCopernicusAnalytics,
  downloadCopernicusZip,
  fetchCopernicusScenePreview,
  getComparisonDateRange,
  getCopernicusOptions,
  normalizeCollectionKey,
  previewCopernicusImagery,
  resolveAvailableForImage,
  searchCopernicusScenes,
  shiftIsoDate,
  type CopernicusCompareGranularity,
  type CopernicusSceneItem,
} from "../api/copernicus.service";

const formatDateInput = (date: Date) => date.toISOString().split("T")[0];

const getDefaultDates = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 30);
  return {
    start: formatDateInput(start),
    end: formatDateInput(end),
  };
};

const addDays = (dateStr: string, days: number) => {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return formatDateInput(d);
};

const extractErrorMessage = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.response?.data?.detail || err?.message || fallback;

export const CopernicusAnalyticsMenu: React.FC = () => {
  const { accessToken } = useAuthStore();
  const token = accessToken?.replace("Bearer ", "").trim() || "";

  const selectedAOIId = useSelectedAOIStore((state) => state.selectedAOIId);
  const layers = useLayersStore((state) => state.layers);
  const { startDate: globalStartDate, endDate: globalEndDate, cloudcover } = useParameter();
  const openArchive = useMapSidebarStore((state) => state.openArchive);

  const {
    activeTab,
    setActiveTab,
    selectedScene: storeSelectedScene,
    clearSelectedScene,
    previewOverlay,
    setPreviewOverlay,
    setOverlayOpacity,
    toggleOverlayVisibility,
    clearPreviewOverlay,
    compareItems,
    compareActive,
    compareEffect,
    differenceResult,
    addCompareItem,
    setComparePair,
    removeCompareItem,
    moveCompareItem,
    swapCompareItems,
    clearCompareItems,
    setCompareActive,
    setCompareEffect,
    setCompareItemSplitRange,
    setCompareItemOpacity,
    toggleCompareItemVisibility,
    triggerCompareFocus,
  } = useCopernicusStore();

  const defaults = useMemo(() => getDefaultDates(), []);

  // Derive active AOI GeoJSON & bbox from selected layer
  const selectedAoiLayer = useMemo(
    () => layers.find((l) => l.id === selectedAOIId) || null,
    [layers, selectedAOIId],
  );

  const aoiGeometry = useMemo(() => {
    const geom = selectedAoiLayer?.geojson?.geometry;
    if (!geom) return null;
    if (geom.type === "Polygon" || geom.type === "MultiPolygon") {
      return geom as {
        type: "Polygon" | "MultiPolygon";
        coordinates: number[][][] | number[][][][];
      };
    }
    return null;
  }, [selectedAoiLayer]);

  const aoiBbox = useMemo<[number, number, number, number] | null>(() => {
    if (!selectedAoiLayer?.geojson) return null;
    try {
      const box = turf.bbox(selectedAoiLayer.geojson);
      if (box.length >= 4 && box.every((v) => Number.isFinite(v))) {
        return [
          Number(box[0].toFixed(6)),
          Number(box[1].toFixed(6)),
          Number(box[2].toFixed(6)),
          Number(box[3].toFixed(6)),
        ];
      }
    } catch {
      // ignore invalid geojson
    }
    return null;
  }, [selectedAoiLayer]);

  // Fetch available options from GET /api/analytics/options/
  const { data: optionsData } = useQuery({
    queryKey: ["copernicus-analytics-options"],
    queryFn: async () => {
      try {
        return await getCopernicusOptions(token);
      } catch {
        return DEFAULT_COPERNICUS_OPTIONS;
      }
    },
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const options = optionsData || DEFAULT_COPERNICUS_OPTIONS;

  // Shared filter state synced with Data page FilterToolbar
  const parsedCloudMax = useMemo(() => {
    try {
      const arr = JSON.parse(cloudcover || "[0,100]");
      return Array.isArray(arr) && typeof arr[1] === "number" ? Math.min(100, arr[1]) : 30;
    } catch {
      return 30;
    }
  }, [cloudcover]);

  const [startDate, setStartDate] = useState<string>(globalStartDate || defaults.start);
  const [endDate, setEndDate] = useState<string>(globalEndDate || defaults.end);
  const [cloudCover, setCloudCover] = useState<number>(parsedCloudMax === 100 ? 30 : parsedCloudMax);

  useEffect(() => {
    if (globalStartDate) setStartDate(globalStartDate);
  }, [globalStartDate]);

  useEffect(() => {
    if (globalEndDate) setEndDate(globalEndDate);
  }, [globalEndDate]);

  // Search tab state
  const [selectedCollections, setSelectedCollections] = useState<string[]>(["sentinel-2-l2a"]);
  const [maxResults, setMaxResults] = useState<number>(15);
  const [searchLoading, setSearchLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [scenes, setScenes] = useState<CopernicusSceneItem[]>([]);
  const [selectedScene, setSelectedScene] = useState<CopernicusSceneItem | null>(null);
  const [comparingSceneId, setComparingSceneId] = useState<string | null>(null);

  // Visualize tab state
  const [visualizeDate, setVisualizeDate] = useState<string>(endDate || defaults.end);
  const [visualizeMode, setVisualizeMode] = useState<"presets" | "custom">("presets");
  const [visualizeLayer, setVisualizeLayer] = useState<string>("true_color");
  const [customBands, setCustomBands] = useState<[string, string, string]>(["B04", "B03", "B02"]);
  const [activeRgbChannel, setActiveRgbChannel] = useState<0 | 1 | 2>(0);
  const [dragOverChannel, setDragOverChannel] = useState<0 | 1 | 2 | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [addingCurrentCompare, setAddingCurrentCompare] = useState(false);

  // Compare two dates state
  const [compareGranularity, setCompareGranularity] =
    useState<CopernicusCompareGranularity>("date");
  const [compareDateA, setCompareDateA] = useState<string>(startDate || defaults.start);
  const [compareDateB, setCompareDateB] = useState<string>(endDate || defaults.end);
  const [compareYearMonth, setCompareYearMonth] = useState<string>(
    (endDate || defaults.end).slice(5, 7),
  );
  const [compareSameLayer, setCompareSameLayer] = useState<boolean>(true);
  const [compareLayerA, setCompareLayerA] = useState<string>("true_color");
  const [compareLayerB, setCompareLayerB] = useState<string>("true_color");
  const [compareDatesLoading, setCompareDatesLoading] = useState(false);

  const activeBbox = aoiBbox || selectedScene?.bbox || null;

  // Analytical (Processing / Download) tab state
  const [analyticalCollection, setAnalyticalCollection] = useState<string>("sentinel-2-l2a");
  const [analyticalLayers, setAnalyticalLayers] = useState<string[]>(["true_color", "ndvi"]);
  const [analyticalPreviewLayer, setAnalyticalPreviewLayer] = useState<string>("true_color");
  const [showMoreLayers, setShowMoreLayers] = useState<boolean>(false);
  const [showMoreBands, setShowMoreBands] = useState<boolean>(false);
  const [outputFormat, setOutputFormat] = useState<string>("TIFF_16BIT");
  const [resolution, setResolution] = useState<string>("MEDIUM");
  const [resx, setResx] = useState<number>(10);
  const [resy, setResy] = useState<number>(10);
  const [crs, setCrs] = useState<string>("EPSG:4326");
  const [mosaicking, setMosaicking] = useState<string>("leastCC");
  const [includeUserdata, setIncludeUserdata] = useState<boolean>(true);
  const [addDatamask, setAddDatamask] = useState<boolean>(false);
  const [clipExtraBands, setClipExtraBands] = useState<boolean>(true);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [zipLoading, setZipLoading] = useState(false);

  const toggleCollection = (id: string) => {
    setSelectedCollections((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id],
    );
  };

  const resolveAnalyticalPreviewTargets = (
    layerList: string[],
    preferred?: string,
  ): string[] => {
    const visLayerMap = new Map(activeCapabilities.layers.map((l) => [l.id, l]));
    const rawBandByKey = new Map(
      activeCapabilities.bands.flatMap((b) => [
        [b.id.toLowerCase(), b],
        ...(b.apiId ? [[b.apiId.toLowerCase(), b] as const] : []),
      ]),
    );

    const previewableVisIds = layerList.filter((id) => {
      const vis = visLayerMap.get(id);
      if (!vis) return false;
      return !vis.allowedFormats || vis.allowedFormats.includes("PNG");
    });

    if (preferred && previewableVisIds.includes(preferred)) {
      return [preferred];
    }

    const selectedRawBands = layerList
      .map((id) => rawBandByKey.get(id.toLowerCase()))
      .filter((b): b is NonNullable<typeof b> => Boolean(b));

    if (selectedRawBands.length === 3 && layerList.length === 3) {
      return selectedRawBands.map((b) => b.id);
    }

    if (previewableVisIds.length > 0) {
      if (analyticalPreviewLayer && previewableVisIds.includes(analyticalPreviewLayer)) {
        return [analyticalPreviewLayer];
      }
      return [previewableVisIds[previewableVisIds.length - 1]];
    }

    // Raw bands only (no PNG allowed for single raw bands): use collection's visualised layer if present
    const firstPreviewable = activeCapabilities.layers.find(
      (l) => !l.allowedFormats || l.allowedFormats.includes("PNG"),
    );
    return firstPreviewable ? [firstPreviewable.id] : [];
  };

  const toggleAnalyticalLayer = (layerId: string) => {
    const isSelected = analyticalLayers.includes(layerId);
    const nextLayers = isSelected
      ? analyticalLayers.length > 1
        ? analyticalLayers.filter((l) => l !== layerId)
        : analyticalLayers
      : [...analyticalLayers, layerId];

    setAnalyticalLayers(nextLayers);
    const nextFocus = !isSelected ? layerId : nextLayers[nextLayers.length - 1];
    if (nextFocus) {
      setAnalyticalPreviewLayer(nextFocus);
    }

    if (activeBbox && nextLayers !== analyticalLayers) {
      const previewTargets = resolveAnalyticalPreviewTargets(nextLayers, nextFocus);
      if (previewOverlay && previewTargets.length > 0) {
        void handleAnalyticalPreviewOnMap(previewTargets);
      }
    }
  };

  const requireAoiBbox = (): [number, number, number, number] | null => {
    if (!aoiBbox) {
      toast.error("Please select or draw a Polygon AOI on the map first.");
      return null;
    }
    return aoiBbox;
  };

  const activeCapabilities = useMemo(() => {
    const sceneForCollection = selectedScene || storeSelectedScene;
    const sameCollection =
      !sceneForCollection?.collection ||
      normalizeCollectionKey(sceneForCollection.collection) ===
        normalizeCollectionKey(analyticalCollection);
    return resolveAvailableForImage(
      analyticalCollection,
      sameCollection ? sceneForCollection : null,
      options,
    );
  }, [analyticalCollection, selectedScene, storeSelectedScene, options]);

  const analyticalAllowedFormats = useMemo(() => {
    const baseFormats =
      options.formats && options.formats.length > 0
        ? options.formats
        : DEFAULT_COPERNICUS_OPTIONS.formats;

    if (analyticalLayers.length === 0) return baseFormats;

    const visById = new Map(activeCapabilities.layers.map((l) => [l.id.toLowerCase(), l]));
    const rawById = new Map(
      activeCapabilities.bands.flatMap((b) => [
        [b.id.toLowerCase(), b],
        ...(b.apiId ? [[b.apiId.toLowerCase(), b] as const] : []),
      ]),
    );

    let allowedSet: Set<string> | null = null;
    for (const selectedId of analyticalLayers) {
      const lower = selectedId.toLowerCase();
      const itemFormats =
        visById.get(lower)?.allowedFormats || rawById.get(lower)?.allowedFormats;
      if (itemFormats && itemFormats.length > 0) {
        if (allowedSet === null) {
          allowedSet = new Set(itemFormats);
        } else {
          allowedSet = new Set(itemFormats.filter((fmt) => allowedSet!.has(fmt)));
        }
      }
    }

    if (!allowedSet || allowedSet.size === 0) {
      const fallbackRaw = rawById.size > 0 && analyticalLayers.some((id) => rawById.has(id.toLowerCase()));
      return fallbackRaw ? ["TIFF_8BIT", "TIFF_16BIT", "TIFF_32BIT"] : baseFormats;
    }

    const filtered = baseFormats.filter((fmt) => allowedSet!.has(fmt));
    return filtered.length > 0 ? filtered : Array.from(allowedSet);
  }, [analyticalLayers, activeCapabilities, options.formats]);

  useEffect(() => {
    if (!analyticalAllowedFormats.includes(outputFormat) && analyticalAllowedFormats[0]) {
      const preferredTiff =
        analyticalAllowedFormats.find((f) => f === "TIFF_16BIT") ||
        analyticalAllowedFormats.find((f) => f === "TIFF_32BIT") ||
        analyticalAllowedFormats[0];
      setOutputFormat(preferredTiff);
    }
  }, [analyticalAllowedFormats, outputFormat]);

  useEffect(() => {
    const validLayerIds = new Set(activeCapabilities.layers.map((l) => l.id));
    const validBandIds = new Set(activeCapabilities.bands.map((b) => b.id));
    const combinedValidIds = new Set([
      ...validLayerIds,
      ...activeCapabilities.bands.map((b) => b.apiId || b.id),
      ...validBandIds,
    ]);

    if (!validLayerIds.has(visualizeLayer) && activeCapabilities.layers[0]?.id) {
      setVisualizeLayer(activeCapabilities.layers[0].id);
    }

    if (customBands.some((b) => !validBandIds.has(b))) {
      setCustomBands(activeCapabilities.defaultRgb);
    }

    setAnalyticalLayers((prev) => {
      const filtered = prev.filter((id) => combinedValidIds.has(id));
      if (filtered.length === prev.length && filtered.length > 0) return prev;
      if (filtered.length > 0) return filtered;
      const fallbackLayers = activeCapabilities.layers.slice(0, 2).map((l) => l.id);
      if (fallbackLayers.length > 0) return fallbackLayers;
      const firstBand = activeCapabilities.bands[0];
      return firstBand ? [firstBand.apiId || firstBand.id] : prev;
    });

    if (!validLayerIds.has(compareLayerA) && activeCapabilities.layers[0]?.id) {
      setCompareLayerA(activeCapabilities.layers[0].id);
    }
    if (!validLayerIds.has(compareLayerB) && activeCapabilities.layers[0]?.id) {
      setCompareLayerB(activeCapabilities.layers[0].id);
    }
  }, [activeCapabilities]);

  const getCollectionLabel = (colId: string) =>
    options.collections.find((c) => c.id === colId)?.label || colId;

  const getLayerLabel = (layerId: string) =>
    activeCapabilities.layers.find((l) => l.id === layerId)?.label ||
    activeCapabilities.bands.find(
      (b) => b.id === layerId || (b.apiId && b.apiId === layerId),
    )?.label ||
    options.layers.find((l) => l.id === layerId)?.label ||
    layerId;

  const activeVisualizeLayers =
    visualizeMode === "custom" ? customBands : [visualizeLayer];

  const activeVisualizeDisplayName =
    visualizeMode === "custom"
      ? `RGB (${customBands.join("/")})`
      : getLayerLabel(visualizeLayer);

  const assignBandToChannel = (channelIdx: 0 | 1 | 2, bandId: string, autoPreview = false) => {
    const next: [string, string, string] = [...customBands] as [string, string, string];
    next[channelIdx] = bandId;
    setCustomBands(next);
    setActiveRgbChannel(((channelIdx + 1) % 3) as 0 | 1 | 2);
    if (autoPreview && aoiBbox) {
      void handlePreviewOnMap(next, visualizeDate);
    }
  };

  // Sync scene triggered from Archive Search "Visualize" button
  const lastHandledNonceRef = React.useRef<number>(0);

  useEffect(() => {
    if (!storeSelectedScene || storeSelectedScene.autoPreviewNonce <= 0) return;
    if (lastHandledNonceRef.current === storeSelectedScene.autoPreviewNonce) return;
    lastHandledNonceRef.current = storeSelectedScene.autoPreviewNonce;

    const sceneObj: CopernicusSceneItem = {
      id: storeSelectedScene.id,
      name: storeSelectedScene.name,
      collection: storeSelectedScene.collection,
      datetime: storeSelectedScene.date,
      bbox: storeSelectedScene.bbox,
      cloud_cover: storeSelectedScene.cloudCover,
      preview_url: storeSelectedScene.thumbnailUrl,
      available_layers: storeSelectedScene.availableLayers,
      available_bands: storeSelectedScene.availableBands,
      polarizations: storeSelectedScene.polarizations,
    };

    const sceneCaps = resolveAvailableForImage(storeSelectedScene.collection, sceneObj, options);
    const validLayerIds = new Set(sceneCaps.layers.map((l) => l.id));
    const validBandIds = new Set(sceneCaps.bands.map((b) => b.id));
    const targetLayers =
      visualizeMode === "custom"
        ? customBands.every((b) => validBandIds.has(b))
          ? customBands
          : sceneCaps.defaultRgb
        : [
            validLayerIds.has(visualizeLayer)
              ? visualizeLayer
              : sceneCaps.layers[0]?.id || visualizeLayer,
          ];
    const targetDisplayName =
      targetLayers.length > 1
        ? `RGB (${targetLayers.join("/")})`
        : sceneCaps.layers.find((l) => l.id === targetLayers[0])?.label || targetLayers[0];

    setSelectedScene(sceneObj);
    setVisualizeDate(storeSelectedScene.date);
    setAnalyticalCollection(storeSelectedScene.collection);
    setCompareDateB(storeSelectedScene.date);
    setCompareYearMonth(storeSelectedScene.date.slice(5, 7));
    if (targetLayers.length === 1) {
      setCompareLayerA(targetLayers[0]);
      setCompareLayerB(targetLayers[0]);
    }

    const bbox = storeSelectedScene.bbox || aoiBbox;
    if (!bbox) return;

    let cancelled = false;
    setPreviewLoading(true);
    loadVisualizationPreview(
      targetLayers,
      storeSelectedScene.date,
      sceneObj,
      storeSelectedScene.collection,
    )
      .then((loaded) => {
        if (!cancelled && loaded) {
          setPreviewOverlay({
            url: loaded.objectUrl,
            isObjectUrl: loaded.isObjectUrl,
            bbox: loaded.bbox,
            label: `${sceneObj.name || sceneObj.id} · ${targetDisplayName}`,
          });
          toast.success(
            `Visualizing ${storeSelectedScene.date} (${targetDisplayName}). Select bands or Add to Compare.`,
          );
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          toast.error(extractErrorMessage(err, "Failed to visualize Sentinel scene."));
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storeSelectedScene?.autoPreviewNonce]);

  // Helper to fetch preview either for the locked scene or date window
  const loadVisualizationPreview = async (
    targetLayers: string[],
    targetDate: string,
    targetScene: CopernicusSceneItem | null,
    targetCollection: string,
    targetEndDate?: string,
  ) => {
    const bbox = aoiBbox || targetScene?.bbox || requireAoiBbox();
    if (!bbox) return null;

    const sceneDate = targetScene?.datetime ? String(targetScene.datetime).slice(0, 10) : null;
    if (targetScene && !targetEndDate && (!sceneDate || sceneDate === targetDate)) {
      try {
        const res = await fetchCopernicusScenePreview(
          targetScene.id,
          {
            bbox,
            start_date: targetDate,
            end_date: addDays(targetDate, 1),
            layers: targetLayers.join(","),
            format: "PNG",
            collection: targetCollection,
          },
          token,
        );
        return { ...res, bbox };
      } catch (sceneErr: any) {
        const status = sceneErr?.response?.status;
        // Fallback to POST /analytics/preview/ when scene GET rejects layer/band/collection
        if (status !== 400 && status !== 404) {
          throw sceneErr;
        }
      }
    }

    const res = await previewCopernicusImagery(
      {
        bbox,
        start_date: targetDate,
        end_date: targetEndDate || addDays(targetDate, 2),
        layers: targetLayers,
        crs: "EPSG:4326",
        cloud_cover: cloudCover,
        collection: targetCollection,
      },
      token,
    );
    return { ...res, bbox };
  };

  // Search scenes via POST /api/analytics/search/
  const handleSearchScenes = async () => {
    const bbox = requireAoiBbox();
    if (!bbox) return;

    setSearchLoading(true);
    setHasSearched(true);
    try {
      const satellites = Array.from(
        new Set(selectedCollections.map((col) => collectionToSatellite(col))),
      );
      const searchLayer = activeCapabilities.layers.some((l) => l.id === visualizeLayer)
        ? visualizeLayer
        : activeCapabilities.layers[0]?.id || "true_color";
      const result = await searchCopernicusScenes(
        {
          bbox,
          start_date: startDate || defaults.start,
          end_date: endDate || defaults.end,
          satellites: satellites.length > 0 ? satellites : ["sentinel-2"],
          layers: [searchLayer],
          format: "PNG",
          resolution: "MEDIUM",
          crs: "EPSG:4326",
          cloud_cover: cloudCover,
          limit: Math.max(1, Math.min(100, Number(maxResults) || 15)),
        },
        token,
      );
      setScenes(result);
      if (result.length === 0) {
        toast.info("No Copernicus scenes matched the selected AOI and filters.");
      } else {
        toast.success(`Found ${result.length} Copernicus scene${result.length > 1 ? "s" : ""}.`);
      }
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to search Copernicus scenes."));
    } finally {
      setSearchLoading(false);
    }
  };

  // Step 2: Click "Visualize" on a scene card -> lock scene/date, open Visualize tab, render preview
  const handleVisualizeScene = async (scene: CopernicusSceneItem) => {
    const bbox = scene.bbox || requireAoiBbox();
    if (!bbox) return;

    const sceneDate = scene.datetime
      ? String(scene.datetime).slice(0, 10)
      : endDate || defaults.end;
    const matchedCol =
      options.collections.find((c) => c.id === scene.collection)?.id || analyticalCollection;

    const sceneCaps = resolveAvailableForImage(matchedCol, scene, options);
    const validLayerIds = new Set(sceneCaps.layers.map((l) => l.id));
    const validBandIds = new Set(sceneCaps.bands.map((b) => b.id));
    const targetLayers =
      visualizeMode === "custom"
        ? customBands.every((b) => validBandIds.has(b))
          ? customBands
          : sceneCaps.defaultRgb
        : [
            validLayerIds.has(visualizeLayer)
              ? visualizeLayer
              : sceneCaps.layers[0]?.id || visualizeLayer,
          ];
    const targetDisplayName =
      targetLayers.length > 1
        ? `RGB (${targetLayers.join("/")})`
        : sceneCaps.layers.find((l) => l.id === targetLayers[0])?.label || targetLayers[0];

    setSelectedScene(scene);
    setVisualizeDate(sceneDate);
    setAnalyticalCollection(matchedCol);
    setActiveTab("visualize");
    setPreviewLoading(true);

    try {
      const loaded = await loadVisualizationPreview(
        targetLayers,
        sceneDate,
        scene,
        matchedCol,
      );
      if (loaded) {
        setPreviewOverlay({
          url: loaded.objectUrl,
          isObjectUrl: loaded.isObjectUrl,
          bbox: loaded.bbox,
          label: `${scene.name || scene.id} · ${targetDisplayName}`,
        });
        toast.success(`Visualizing ${sceneDate} (${targetDisplayName}). Select bands or Add to Compare.`);
      }
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to visualize scene."));
    } finally {
      setPreviewLoading(false);
    }
  };

  // Add a search scene directly to Compare list
  const handleAddSceneToCompare = async (scene: CopernicusSceneItem) => {
    const bbox = scene.bbox || requireAoiBbox();
    if (!bbox) return;

    const sceneDate = scene.datetime
      ? String(scene.datetime).slice(0, 10)
      : startDate || defaults.start;
    const colId = scene.collection || analyticalCollection;
    const colLabel = getCollectionLabel(colId);

    const sceneCaps = resolveAvailableForImage(colId, scene, options);
    const validLayerIds = new Set(sceneCaps.layers.map((l) => l.id));
    const validBandIds = new Set(sceneCaps.bands.map((b) => b.id));
    const targetLayers =
      visualizeMode === "custom"
        ? customBands.every((b) => validBandIds.has(b))
          ? customBands
          : sceneCaps.defaultRgb
        : [
            validLayerIds.has(visualizeLayer)
              ? visualizeLayer
              : sceneCaps.layers[0]?.id || visualizeLayer,
          ];
    const targetDisplayName =
      targetLayers.length > 1
        ? `RGB (${targetLayers.join("/")})`
        : sceneCaps.layers.find((l) => l.id === targetLayers[0])?.label || targetLayers[0];

    setComparingSceneId(scene.id);
    try {
      const loaded = await loadVisualizationPreview(targetLayers, sceneDate, scene, colId);
      if (!loaded) return;
      addCompareItem({
        sceneId: scene.id,
        title: `${colLabel}: ${targetDisplayName}`,
        collection: colId,
        layer: targetLayers.join(","),
        date: sceneDate,
        bbox: loaded.bbox,
        url: loaded.objectUrl,
        isObjectUrl: loaded.isObjectUrl,
      });
      toast.success(`Added ${sceneDate} (${targetDisplayName}) to Compare.`);
      if (compareItems.length + 1 >= 2) {
        setActiveTab("compare");
      }
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to load scene image for comparison."));
    } finally {
      setComparingSceneId(null);
    }
  };

  // Preview active layer/bands in Visualize tab on MapView
  const handlePreviewOnMap = async (overrideLayers?: string[], overrideDate?: string) => {
    const targetLayers = overrideLayers || activeVisualizeLayers;
    const targetDate = overrideDate || visualizeDate || endDate || defaults.end;
    const bbox = aoiBbox || selectedScene?.bbox || requireAoiBbox();
    if (!bbox) return;

    setPreviewLoading(true);
    try {
      const loaded = await loadVisualizationPreview(
        targetLayers,
        targetDate,
        selectedScene,
        analyticalCollection,
      );
      if (loaded) {
        const displayTitle =
          targetLayers.length > 1
            ? `Bands (${targetLayers.join(", ")})`
            : getLayerLabel(targetLayers[0]);
        setPreviewOverlay({
          url: loaded.objectUrl,
          isObjectUrl: loaded.isObjectUrl,
          bbox: loaded.bbox,
          label: `${selectedScene?.name || selectedAoiLayer?.label || "AOI"} (${targetDate}) — ${displayTitle}`,
        });
        toast.success(`Rendered ${displayTitle} on map.`);
      }
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to render Copernicus preview."));
    } finally {
      setPreviewLoading(false);
    }
  };

  // Preview selected layers/bands from the Analytical tab directly inside the AOI box
  const handleAnalyticalPreviewOnMap = async (overrideLayers?: string[]) => {
    const targetLayers =
      overrideLayers || resolveAnalyticalPreviewTargets(analyticalLayers);
    if (targetLayers.length === 0) {
      toast.info(
        `No visualised PNG preview layers exist for ${getCollectionLabel(analyticalCollection)} — use Download Raster in TIFF format.`,
      );
      return;
    }
    const reqStart = startDate || defaults.start;
    const reqEnd = endDate || defaults.end;
    const bbox = aoiBbox || selectedScene?.bbox || requireAoiBbox();
    if (!bbox) return;

    setPreviewLoading(true);
    try {
      const res = await previewCopernicusImagery(
        {
          bbox,
          start_date: reqStart,
          end_date: reqEnd,
          layers: targetLayers,
          crs: "EPSG:4326",
          cloud_cover: cloudCover,
          collection: analyticalCollection,
        },
        token,
      );
      const displayTitle =
        targetLayers.length > 1
          ? `Bands (${targetLayers.join(", ")})`
          : getLayerLabel(targetLayers[0]);
      setPreviewOverlay({
        url: res.objectUrl,
        isObjectUrl: res.isObjectUrl,
        bbox,
        label: `${selectedAoiLayer?.label || selectedScene?.name || getCollectionLabel(analyticalCollection)} (${reqStart} → ${reqEnd}) — ${displayTitle}`,
      });
      toast.success(`Previewing ${displayTitle} on AOI box.`);
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to preview selected analytical layers."));
    } finally {
      setPreviewLoading(false);
    }
  };

  // Add currently visualized scene/date + selected band/layer directly to Compare list
  const handleAddCurrentVisualizeToCompare = async () => {
    const targetDate = visualizeDate || endDate || defaults.end;
    const bbox = aoiBbox || selectedScene?.bbox || requireAoiBbox();
    if (!bbox) return;

    setAddingCurrentCompare(true);
    try {
      const loaded = await loadVisualizationPreview(
        activeVisualizeLayers,
        targetDate,
        selectedScene,
        analyticalCollection,
      );
      if (!loaded) return;

      addCompareItem({
        sceneId: selectedScene?.id,
        title: `${getCollectionLabel(analyticalCollection)}: ${activeVisualizeDisplayName}`,
        collection: analyticalCollection,
        layer: activeVisualizeLayers.join(","),
        date: targetDate,
        bbox: loaded.bbox,
        url: loaded.objectUrl,
        isObjectUrl: loaded.isObjectUrl,
      });
      toast.success(`Added ${targetDate} (${activeVisualizeDisplayName}) to Compare.`);
      if (compareItems.length + 1 >= 2) {
        setActiveTab("compare");
      }
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to add visualized layer to Compare."));
    } finally {
      setAddingCurrentCompare(false);
    }
  };

  // Run Date/Month/Year comparison between Image A and Image B
  const runDateRangeComparison = async (params: {
    dateA: string;
    dateB: string;
    granularity: CopernicusCompareGranularity;
    layersA: string[];
    layersB: string[];
    yearMonth?: string;
    anchorSceneB?: CopernicusSceneItem | null;
  }) => {
    const bbox = aoiBbox || params.anchorSceneB?.bbox || selectedScene?.bbox || requireAoiBbox();
    if (!bbox) return;

    const anchorForYear = `2000-${params.yearMonth || params.dateB.slice(5, 7) || "01"}-01`;
    const rangeA = getComparisonDateRange(params.dateA, params.granularity, anchorForYear);
    const rangeB = getComparisonDateRange(params.dateB, params.granularity, anchorForYear);

    const layerLabel = (list: string[]) =>
      list.length > 1 ? `RGB (${list.join("/")})` : getLayerLabel(list[0]);

    setCompareDatesLoading(true);
    try {
      const sceneBForExactDate =
        params.granularity === "date" && params.anchorSceneB ? params.anchorSceneB : null;

      const [resA, resB] = await Promise.all([
        loadVisualizationPreview(
          params.layersA,
          rangeA.start_date,
          selectedScene ? { ...selectedScene, datetime: undefined } : null,
          analyticalCollection,
          rangeA.end_date,
        ).then((r) => {
          if (!r) throw new Error("AOI bounding box required.");
          return r;
        }),
        sceneBForExactDate
          ? loadVisualizationPreview(
              params.layersB,
              rangeB.start_date,
              sceneBForExactDate,
              analyticalCollection,
            ).then((r) => {
              if (!r) throw new Error("AOI bounding box required.");
              return r;
            })
          : previewCopernicusImagery(
              {
                bbox,
                start_date: rangeB.start_date,
                end_date: rangeB.end_date,
                layers: params.layersB,
                crs: "EPSG:4326",
                cloud_cover: cloudCover,
                collection: analyticalCollection,
              },
              token,
            ).then((r) => ({ ...r, bbox })),
      ]);

      const colLabel = getCollectionLabel(analyticalCollection);
      setComparePair([
        {
          sceneId: selectedScene?.id,
          title: `${colLabel}: ${layerLabel(params.layersA)}`,
          collection: analyticalCollection,
          layer: params.layersA.join(","),
          date: rangeA.label,
          bbox,
          url: resA.objectUrl,
          isObjectUrl: resA.isObjectUrl,
        },
        {
          sceneId: sceneBForExactDate?.id || selectedScene?.id,
          title: `${colLabel}: ${layerLabel(params.layersB)}`,
          collection: analyticalCollection,
          layer: params.layersB.join(","),
          date: rangeB.label,
          bbox,
          url: resB.objectUrl,
          isObjectUrl: resB.isObjectUrl,
        },
      ]);
      setActiveTab("compare");
      toast.success(`Loaded comparison: ${rangeA.label} vs ${rangeB.label}.`);
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to load imagery for selected comparison dates."));
    } finally {
      setCompareDatesLoading(false);
    }
  };

  // Compare two chosen dates/months/years side-by-side / split / difference in 1 click
  const handleCompareTwoDates = async () => {
    if (!compareDateA || !compareDateB) {
      toast.error("Please select both Date A and Date B to compare.");
      return;
    }

    const layersB = visualizeMode === "custom" && compareSameLayer ? customBands : [compareLayerB];
    const layersA = compareSameLayer ? layersB : [compareLayerA];

    await runDateRangeComparison({
      dateA: compareDateA,
      dateB: compareDateB,
      granularity: compareGranularity,
      layersA,
      layersB,
      yearMonth: compareYearMonth,
      anchorSceneB: selectedScene,
    });
  };

  // One-click compare from currently visualized image against a shifted Day / Month / Year
  const handleQuickCompareCurrentWithOffset = async (
    unit: "days" | "months" | "years",
    delta: number,
  ) => {
    const baseDate = visualizeDate || endDate || defaults.end;
    const shiftedDate = shiftIsoDate(baseDate, unit, delta);
    const nextGranularity: CopernicusCompareGranularity =
      unit === "years" ? "year" : unit === "months" ? "month" : "date";

    setCompareGranularity(nextGranularity);
    setCompareDateA(shiftedDate);
    setCompareDateB(baseDate);
    setCompareYearMonth(baseDate.slice(5, 7));
    setCompareSameLayer(true);
    if (activeVisualizeLayers.length === 1) {
      setCompareLayerA(activeVisualizeLayers[0]);
      setCompareLayerB(activeVisualizeLayers[0]);
    }

    await runDateRangeComparison({
      dateA: shiftedDate,
      dateB: baseDate,
      granularity: nextGranularity,
      layersA: activeVisualizeLayers,
      layersB: activeVisualizeLayers,
      yearMonth: baseDate.slice(5, 7),
      anchorSceneB: selectedScene,
    });
  };

  // Download single/multi-band analytical raster via POST /api/analytics/
  const handleDownloadAnalytics = async (
    overrideFormat?: string,
    overrideLayers?: string[],
    overrideDate?: string,
  ) => {
    const targetBbox = aoiBbox || selectedScene?.bbox || requireAoiBbox();
    if (!targetBbox) return;

    const layersToExport =
      overrideLayers && overrideLayers.length > 0
        ? overrideLayers
        : analyticalLayers.length > 0
          ? analyticalLayers
          : [activeCapabilities.layers[0]?.id || "true_color"];
    const fmt = overrideFormat || outputFormat;
    const ext = fmt.startsWith("TIFF") ? "tif" : fmt.toLowerCase();
    const baseName = (selectedAoiLayer?.label || selectedScene?.name || "copernicus_aoi").replace(
      /[^a-zA-Z0-9._-]/g,
      "_",
    );
    const filename = `${baseName}_${analyticalCollection}_${layersToExport[0] || "layer"}.${ext}`;

    const useGeoJson = Boolean(aoiGeometry) && !overrideDate;
    const reqStartDate = overrideDate || startDate || defaults.start;
    const reqEndDate = overrideDate ? addDays(overrideDate, 2) : endDate || defaults.end;

    setDownloadLoading(true);
    try {
      const savedAs = await downloadCopernicusAnalytics(
        {
          ...(useGeoJson && aoiGeometry
            ? {
                geojson: {
                  type: "Feature",
                  geometry: aoiGeometry,
                },
              }
            : { bbox: targetBbox }),
          start_date: reqStartDate,
          end_date: reqEndDate,
          start_time: "00:00:00",
          end_time: "23:59:59",
          collection: analyticalCollection,
          layers: layersToExport,
          format: fmt,
          resolution,
          ...(resolution === "CUSTOM"
            ? {
                resx: Math.max(1, Number(resx) || 10),
                resy: Math.max(1, Number(resy) || 10),
              }
            : {}),
          crs,
          cloud_cover: cloudCover,
          mosaicking,
          include_userdata: includeUserdata,
          add_datamask_to_raw: addDatamask,
          clip_extra_bands: clipExtraBands,
        },
        filename,
        token,
      );
      toast.success(`Downloaded ${savedAs}`);
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to download Copernicus analytics."));
    } finally {
      setDownloadLoading(false);
    }
  };

  // Download batch ZIP via POST /api/analytics/zip/
  const handleDownloadZip = async () => {
    const targetBbox = aoiBbox || selectedScene?.bbox || requireAoiBbox();
    if (!targetBbox) return;

    const baseName = (selectedAoiLayer?.label || selectedScene?.name || "copernicus_batch").replace(
      /[^a-zA-Z0-9._-]/g,
      "_",
    );
    const filename = `${baseName}_copernicus.zip`;

    const targetSatellite = collectionToSatellite(analyticalCollection) || "sentinel-2";
    const zipLayers =
      analyticalLayers.length > 0
        ? analyticalLayers
        : [activeCapabilities.layers[0]?.id || "true_color"];

    setZipLoading(true);
    try {
      const savedAs = await downloadCopernicusZip(
        {
          bbox: targetBbox,
          start_date: startDate || defaults.start,
          end_date: endDate || defaults.end,
          satellites: [targetSatellite],
          layers: zipLayers,
          format: outputFormat === "PNG" ? "PNG" : "TIFF_8BIT",
          resolution: resolution === "CUSTOM" ? "MEDIUM" : resolution,
          crs: crs === "UTM" ? "EPSG:4326" : crs,
          cloud_cover: cloudCover,
          limit: Math.max(1, Math.min(20, Number(maxResults) || 5)),
        },
        filename,
        token,
      );
      toast.success(`Downloaded ${savedAs}`);
    } catch (err: any) {
      toast.error(extractErrorMessage(err, "Failed to download Copernicus ZIP bundle."));
    } finally {
      setZipLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-white text-gray-800">
      {/* CDSE Subtitle & Synced AOI Strip */}
      <div className="border-b border-gray-100 bg-[#EFFBFD]/70 px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#2c6671] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">
              CDSE
            </span>
            <div>
              <p className="text-xs font-semibold text-[#2c6671]">
                Sentinel Data & Process Explorer
              </p>
              <p className="text-[11px] text-gray-500">
                Copernicus Analytics (Sentinel Provider Only)
              </p>
            </div>
          </div>

          {selectedAoiLayer ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#2c6671]/25 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#2c6671]">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="max-w-[120px] truncate">{selectedAoiLayer.label}</span>
              {typeof selectedAoiLayer.area === "number" && (
                <span className="text-gray-400">({selectedAoiLayer.area.toFixed(1)} km²)</span>
              )}
            </span>
          ) : (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
              No AOI Selected
            </span>
          )}
        </div>
      </div>

      {/* Segmented Navigation Tabs: Search | Visualize | Analytical | Compare */}
      <div className="grid grid-cols-4 border-b border-gray-200 bg-gray-50/70 px-2 pt-1.5">
        {(
          [
            { id: "search", label: "Search", icon: Search },
            { id: "visualize", label: "Visualize", icon: Layers },
            { id: "analytical", label: "Analytical", icon: Sliders },
            { id: "compare", label: "Compare", icon: ArrowLeftRight, count: compareItems.length },
          ] as Array<{ id: CopernicusTab; label: string; icon: any; count?: number }>
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex cursor-pointer items-center justify-center gap-1 border-b-2 px-1.5 py-2 text-xs font-semibold transition-colors ${isActive
                ? "border-[#2c6671] bg-white text-[#2c6671]"
                : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === "number" && tab.count > 0 && (
                <span className="rounded-full bg-[#2c6671] px-1.5 py-0.5 text-[10px] leading-none font-bold text-white">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Map Preview Bar (shown whenever single preview is live) */}
      {!compareActive && previewOverlay && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-100 bg-cyan-50/70 px-4 py-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 shrink-0 text-[#2c6671]" />
            <span className="truncate text-[11px] font-medium text-[#2c6671]">
              Map Overlay: {previewOverlay.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={previewOverlay.opacity}
              onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
              aria-label="Overlay opacity"
              className="accent-[#2c6671] h-1 w-16 cursor-pointer"
            />
            <button
              type="button"
              onClick={toggleOverlayVisibility}
              className="rounded p-1 text-[#2c6671] hover:bg-cyan-100"
              title={previewOverlay.visible ? "Hide overlay" : "Show overlay"}
            >
              {previewOverlay.visible ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={clearPreviewOverlay}
              className="rounded p-1 text-red-500 hover:bg-red-50"
              title="Remove overlay from map"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Shared Area, Time & Cloud Section (Search & Analytical tabs) */}
        {(activeTab === "search" || activeTab === "analytical") && (
          <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50/50 p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#2c6671] uppercase">
                <Calendar className="h-3.5 w-3.5" />
                Area & Time Window
              </span>
              {aoiBbox && (
                <span className="font-mono text-[10px] text-gray-500">
                  [{aoiBbox[0].toFixed(2)}, {aoiBbox[1].toFixed(2)} → {aoiBbox[2].toFixed(2)},{" "}
                  {aoiBbox[3].toFixed(2)}]
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-gray-600">From Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-gray-600">To Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-gray-600">Max Cloud Coverage</span>
                <span className="rounded bg-[#EFFBFD] px-1.5 py-0.5 font-semibold text-[#2c6671]">
                  {cloudCover}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={cloudCover}
                onChange={(e) => setCloudCover(Number(e.target.value))}
                className="accent-[#2c6671] h-1.5 w-full cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* TAB 1: SEARCH */}
        {activeTab === "search" && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-[11px] font-bold tracking-wider text-[#2c6671] uppercase">
                Data Sources
              </div>
              <div className="grid grid-cols-2 gap-2">
                {options.collections.map((col) => {
                  const checked = selectedCollections.includes(col.id);
                  return (
                    <label
                      key={col.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition ${checked
                        ? "border-[#2c6671] bg-[#EFFBFD] text-[#2c6671]"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCollection(col.id)}
                        className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-end gap-2.5 pt-1">
                <div className="w-28">
                  <label className="mb-1 block text-[11px] font-medium text-gray-600">
                    Max Results
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={maxResults}
                    onChange={(e) => setMaxResults(Number(e.target.value))}
                    className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSearchScenes}
                  disabled={searchLoading || !aoiBbox}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#2c6671] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#225059] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {searchLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  <span>{searchLoading ? "Searching..." : "Search Scenes"}</span>
                </button>
              </div>
            </div>

            {/* Scene Results */}
            <div className="space-y-2">
              {!hasSearched ? (
                <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50/60 px-4 py-6 text-center text-xs text-gray-500">
                  Select an AOI on the map, pick your Sentinel collections, and click{" "}
                  <span className="font-semibold text-[#2c6671]">Search Scenes</span> to discover
                  Copernicus products or add scenes by date to{" "}
                  <span className="font-semibold text-[#2c6671]">Compare</span>.
                </div>
              ) : scenes.length === 0 && !searchLoading ? (
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-5 text-center text-xs text-gray-500">
                  No scenes found for the current filters. Try widening the date range or increasing
                  max cloud coverage.
                </div>
              ) : (
                scenes.map((scene) => (
                  <div
                    key={scene.id}
                    className="rounded-lg border border-gray-200 bg-white p-3 transition hover:border-[#2c6671]/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-gray-800" title={scene.id}>
                          {scene.name || scene.id}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                          <span className="rounded bg-[#EFFBFD] px-1.5 py-0.5 font-medium text-[#2c6671]">
                            {scene.collection || scene.satellite || "Sentinel"}
                          </span>
                          {scene.datetime && <span>{String(scene.datetime).slice(0, 10)}</span>}
                          {typeof scene.cloud_cover === "number" && (
                            <span>Cloud: {Math.round(scene.cloud_cover)}%</span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleVisualizeScene(scene)}
                          disabled={previewLoading}
                          title="Open scene in Visualize tab and select bands"
                          className="flex cursor-pointer items-center gap-1 rounded bg-[#2c6671] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#225059] disabled:opacity-50"
                        >
                          <Layers className="h-3 w-3" />
                          <span>Visualize</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddSceneToCompare(scene)}
                          disabled={comparingSceneId === scene.id}
                          title="Add this scene directly to Compare panel"
                          className="flex cursor-pointer items-center gap-1 rounded border border-[#2c6671] px-2 py-1 text-[11px] font-semibold text-[#2c6671] hover:bg-[#EFFBFD] disabled:opacity-50"
                        >
                          {comparingSceneId === scene.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <ArrowLeftRight className="h-3 w-3" />
                          )}
                          <span>Compare</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: VISUALIZE (Date Stepper + Selected Scene + Presets/Bands + Add to Compare) */}
        {activeTab === "visualize" && (
          <div className="space-y-3.5">
            {/* Copernicus Date Stepper & Active Scene Bar */}
            <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center overflow-hidden rounded border border-gray-200 bg-white">
                  <button
                    type="button"
                    onClick={() => {
                      const prevDate = addDays(visualizeDate, -1);
                      setVisualizeDate(prevDate);
                      setSelectedScene(null);
                      void handlePreviewOnMap(activeVisualizeLayers, prevDate);
                    }}
                    title="Previous day"
                    className="cursor-pointer border-r border-gray-200 px-2 py-1.5 text-gray-600 hover:bg-gray-100"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="date"
                    value={visualizeDate}
                    onChange={(e) => {
                      setVisualizeDate(e.target.value);
                      setSelectedScene(null);
                    }}
                    className="px-2 py-1 text-xs font-semibold text-gray-800 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextDate = addDays(visualizeDate, 1);
                      setVisualizeDate(nextDate);
                      setSelectedScene(null);
                      void handlePreviewOnMap(activeVisualizeLayers, nextDate);
                    }}
                    title="Next day"
                    className="cursor-pointer border-l border-gray-200 px-2 py-1.5 text-gray-600 hover:bg-gray-100"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <span className="rounded bg-[#EFFBFD] px-2 py-1 text-[11px] font-semibold text-[#2c6671]">
                  Cloud ≤ {cloudCover}%
                </span>
              </div>

              {selectedScene ? (
                <div className="flex items-center justify-between gap-2 rounded border border-[#2c6671]/25 bg-white px-2.5 py-1.5">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#2c6671] uppercase">
                      Active Scene:
                    </span>{" "}
                    <span className="truncate text-[11px] font-medium text-gray-800">
                      {selectedScene.name || selectedScene.id}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={openArchive}
                      className="cursor-pointer text-[11px] font-semibold text-[#2c6671] hover:underline"
                    >
                      Archive
                    </button>
                    <span className="text-gray-300">|</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab("search")}
                      className="cursor-pointer text-[11px] font-semibold text-[#2c6671] hover:underline"
                    >
                      Search
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedScene(null);
                        clearSelectedScene();
                      }}
                      title="Unlock scene"
                      className="cursor-pointer rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-[11px] text-gray-500">
                  <span>Visualizing mosaic for {visualizeDate}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openArchive}
                      className="cursor-pointer font-semibold text-[#2c6671] hover:underline"
                    >
                      Archive
                    </button>
                    <span className="text-gray-300">|</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab("search")}
                      className="cursor-pointer font-semibold text-[#2c6671] hover:underline"
                    >
                      Search →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Collection Header + Copernicus Action Bar (with Add to Compare badge) */}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2">
              <select
                value={analyticalCollection}
                onChange={(e) => setAnalyticalCollection(e.target.value)}
                aria-label="Sentinel collection"
                className="min-w-0 flex-1 bg-transparent text-xs font-bold text-[#2c6671] outline-none"
              >
                {options.collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddCurrentVisualizeToCompare}
                  disabled={addingCurrentCompare || !aoiBbox}
                  title="Add current scene & band selection to Compare"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#2c6671] bg-[#EFFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#2c6671] transition hover:bg-[#d8f3f7] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addingCurrentCompare ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ArrowLeftRight className="h-3 w-3" />
                  )}
                  <span>Add to Compare</span>
                  {compareItems.length > 0 && (
                    <span className="rounded-full bg-[#2c6671] px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {compareItems.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {compareItems.length === 1 && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-cyan-200 bg-cyan-50/70 px-3 py-2 text-[11px] text-[#2c6671]">
                <span>
                  1st image saved ({compareItems[0].date} · {compareItems[0].layer}). Pick a 2nd
                  scene or band and click <strong>Add to Compare</strong>.
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={openArchive}
                    className="cursor-pointer font-bold underline"
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("search")}
                    className="cursor-pointer font-bold underline"
                  >
                    Search 2nd
                  </button>
                </div>
              </div>
            )}

            {/* Presets vs Custom Bands Selector */}
            <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-[#2c6671] uppercase">
                  Layer & Band Selection
                </span>
                <div className="inline-flex rounded-md border border-gray-200 bg-gray-100 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setVisualizeMode("presets")}
                    className={`cursor-pointer rounded px-2.5 py-1 transition ${visualizeMode === "presets"
                      ? "bg-white text-[#2c6671] shadow-xs"
                      : "text-gray-500 hover:text-gray-700"
                      }`}
                  >
                    Presets
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualizeMode("custom")}
                    className={`cursor-pointer rounded px-2.5 py-1 transition ${visualizeMode === "custom"
                      ? "bg-white text-[#2c6671] shadow-xs"
                      : "text-gray-500 hover:text-gray-700"
                      }`}
                  >
                    Custom Bands
                  </button>
                </div>
              </div>

              {/* Image / Collection Capability Strip */}
              <div className="rounded-md border border-[#2c6671]/20 bg-[#EFFBFD]/70 px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span
                    className="max-w-[195px] truncate text-[11px] font-semibold text-[#2c6671]"
                    title={selectedScene?.name || activeCapabilities.sensorLabel}
                  >
                    Available for {selectedScene?.name || activeCapabilities.sensorLabel}
                  </span>
                  <span className="rounded border border-[#2c6671]/20 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#2c6671]">
                    {activeCapabilities.layers.length} layers · {activeCapabilities.bands.length} bands
                    {activeCapabilities.fromSceneMetadata ? " · Scene" : ""}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {activeCapabilities.bands.map((band) => (
                    <span
                      key={band.id}
                      title={`${band.label} (${band.desc})`}
                      className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-gray-700"
                    >
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: band.color }}
                      />
                      {band.label}
                    </span>
                  ))}
                </div>
              </div>

              {visualizeMode === "presets" ? (
                <div className="space-y-2">
                  {activeCapabilities.layers.length === 0 ? (
                    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                      No visualised presets available for{" "}
                      <strong>{getCollectionLabel(analyticalCollection)}</strong>. Switch to{" "}
                      <button
                        type="button"
                        onClick={() => setActiveTab("analytical")}
                        className="cursor-pointer font-bold underline"
                      >
                        Analytical
                      </button>{" "}
                      to export raw GeoTIFF data.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {(showMoreLayers
                          ? activeCapabilities.layers
                          : activeCapabilities.layers.filter((l) => !l.showMore || l.id === visualizeLayer)
                        ).map((layerOpt) => {
                          const selected = visualizeLayer === layerOpt.id;
                          return (
                            <button
                              key={layerOpt.id}
                              type="button"
                              title={layerOpt.description || layerOpt.label}
                              onClick={() => {
                                setVisualizeLayer(layerOpt.id);
                                if (activeBbox) {
                                  void handlePreviewOnMap([layerOpt.id], visualizeDate);
                                }
                              }}
                              className={`cursor-pointer truncate rounded-md border px-3 py-2 text-left text-xs font-medium transition ${selected
                                ? "border-[#2c6671] bg-[#EFFBFD] text-[#2c6671] shadow-xs"
                                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                            >
                              {layerOpt.label}
                            </button>
                          );
                        })}
                      </div>
                      {activeCapabilities.layers.some((l) => l.showMore) && (
                        <button
                          type="button"
                          onClick={() => setShowMoreLayers((v) => !v)}
                          className="cursor-pointer text-[11px] font-semibold text-[#2c6671] hover:underline"
                        >
                          {showMoreLayers
                            ? "Show fewer layers"
                            : `+ Show ${activeCapabilities.layers.filter((l) => l.showMore).length} more layers`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Copernicus-style R / G / B drag-and-drop & click-to-assign channel slots */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-gray-600">
                        Drag or click bands into R / G / B slots
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-[#2c6671]">
                        {customBands.join(" / ")}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { idx: 0 as const, label: "R", badgeClass: "bg-red-500 text-white" },
                          { idx: 1 as const, label: "G", badgeClass: "bg-green-600 text-white" },
                          { idx: 2 as const, label: "B", badgeClass: "bg-blue-600 text-white" },
                        ]
                      ).map((slot) => {
                        const isSelectedSlot = activeRgbChannel === slot.idx;
                        const isDragTarget = dragOverChannel === slot.idx;
                        return (
                          <button
                            key={slot.label}
                            type="button"
                            onClick={() => setActiveRgbChannel(slot.idx)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDragOverChannel(slot.idx);
                            }}
                            onDragLeave={() => setDragOverChannel(null)}
                            onDrop={(e) => {
                              e.preventDefault();
                              setDragOverChannel(null);
                              const droppedBand = e.dataTransfer.getData("text/plain");
                              if (droppedBand) {
                                assignBandToChannel(slot.idx, droppedBand, true);
                              }
                            }}
                            className={`flex cursor-pointer items-center justify-between rounded-md border px-2 py-2 transition ${
                              isDragTarget
                                ? "border-[#2c6671] bg-[#EFFBFD] ring-2 ring-[#2c6671]/40"
                                : isSelectedSlot
                                  ? "border-[#2c6671] bg-[#EFFBFD]/60 ring-1 ring-[#2c6671]/30"
                                  : "border-gray-200 bg-gray-50 hover:border-gray-300"
                            }`}
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${slot.badgeClass}`}
                            >
                              {slot.label}
                            </span>
                            <span className="font-mono text-xs font-bold text-gray-800">
                              {customBands[slot.idx]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Band Composites */}
                  {activeCapabilities.composites.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-gray-600">
                        Quick Band Composites
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeCapabilities.composites.map((comp) => {
                          const isActiveComp =
                            customBands[0] === comp.bands[0] &&
                            customBands[1] === comp.bands[1] &&
                            customBands[2] === comp.bands[2];
                          return (
                            <button
                              key={comp.label}
                              type="button"
                              onClick={() => {
                                setCustomBands(comp.bands);
                                if (aoiBbox) {
                                  void handlePreviewOnMap(comp.bands, visualizeDate);
                                }
                              }}
                              className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                isActiveComp
                                  ? "border-[#2c6671] bg-[#2c6671] text-white"
                                  : "border-[#2c6671]/25 bg-[#EFFBFD]/70 text-[#2c6671] hover:bg-[#d8f3f7]"
                              }`}
                            >
                              {comp.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Draggable Spectral / Polarization Bands Palette */}
                  <div>
                    <p className="mb-1.5 text-[11px] font-medium text-gray-600">
                      Available Bands (click assigns to{" "}
                      <strong className="text-[#2c6671]">
                        {["R", "G", "B"][activeRgbChannel]}
                      </strong>{" "}
                      or drag onto R/G/B)
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {activeCapabilities.bands.map((band) => {
                        const assignedChannels = (["R", "G", "B"] as const).filter(
                          (_, chIdx) => customBands[chIdx] === band.id,
                        );
                        return (
                          <button
                            key={band.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData("text/plain", band.id);
                            }}
                            onClick={() => assignBandToChannel(activeRgbChannel, band.id, true)}
                            className={`flex cursor-grab flex-col items-start rounded border px-2 py-1.5 text-left transition active:cursor-grabbing ${
                              assignedChannels.length > 0
                                ? "border-[#2c6671] bg-[#EFFBFD]"
                                : "border-gray-200 bg-white hover:bg-gray-50"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-800">
                                <span
                                  className="inline-block h-2 w-2 rounded-full"
                                  style={{ backgroundColor: band.color }}
                                />
                                {band.id}
                              </span>
                              {assignedChannels.length > 0 && (
                                <span className="rounded bg-[#2c6671] px-1 text-[9px] font-bold text-white">
                                  {assignedChannels.join("")}
                                </span>
                              )}
                            </div>
                            <span className="mt-0.5 truncate text-[10px] text-gray-500">
                              {band.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {compareItems.length >= 2 && (
              <button
                type="button"
                onClick={() => setActiveTab("compare")}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2c6671] bg-[#EFFBFD] px-3 py-2 text-xs font-bold text-[#2c6671] transition hover:bg-[#d8f3f7]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Compare Selected Images ({compareItems.length})</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handlePreviewOnMap()}
                disabled={previewLoading || !activeBbox}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2c6671] bg-white px-3 py-2 text-xs font-semibold text-[#2c6671] transition hover:bg-[#EFFBFD] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {previewLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>{previewLoading ? "Rendering..." : "Preview on Map"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadAnalytics("PNG", activeVisualizeLayers, visualizeDate)
                }
                disabled={downloadLoading || !activeBbox}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#2c6671] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#225059] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {downloadLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Download PNG</span>
              </button>
            </div>

            {/* One-click compare same image across Day / Month / Year */}
            <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#2c6671]">
                  Compare This Image Across Time
                </span>
                <span className="text-[10px] text-gray-500">
                  vs {visualizeDate}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: "-7 Days", unit: "days" as const, delta: -7 },
                  { label: "-1 Month", unit: "months" as const, delta: -1 },
                  { label: "-1 Year", unit: "years" as const, delta: -1 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={compareDatesLoading || !activeBbox}
                    onClick={() => void handleQuickCompareCurrentWithOffset(preset.unit, preset.delta)}
                    className="cursor-pointer rounded border border-[#2c6671]/25 bg-white px-2 py-1 text-[11px] font-semibold text-[#2c6671] transition hover:bg-[#EFFBFD] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const base = visualizeDate || endDate || defaults.end;
                    setCompareDateB(base);
                    setCompareYearMonth(base.slice(5, 7));
                    setCompareSameLayer(true);
                    if (activeVisualizeLayers.length === 1) {
                      setCompareLayerA(activeVisualizeLayers[0]);
                      setCompareLayerB(activeVisualizeLayers[0]);
                    }
                    setActiveTab("compare");
                  }}
                  className="cursor-pointer rounded border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 transition hover:bg-gray-100"
                >
                  Pick Date
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ANALYTICAL */}
        {activeTab === "analytical" && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-[11px] font-bold tracking-wider text-[#2c6671] uppercase">
                Processing & Export Parameters
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-gray-600">
                  Collection
                </label>
                <select
                  value={analyticalCollection}
                  onChange={(e) => setAnalyticalCollection(e.target.value)}
                  className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                >
                  {options.collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-[11px] font-medium text-gray-600">
                    Output Layers & Bands
                  </label>
                  <span className="truncate text-[10px] font-semibold text-[#2c6671]">
                    {activeCapabilities.sensorLabel}
                  </span>
                </div>
                {activeCapabilities.layers.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      {(showMoreLayers
                        ? activeCapabilities.layers
                        : activeCapabilities.layers.filter(
                            (l) => !l.showMore || analyticalLayers.includes(l.id),
                          )
                      ).map((layerOpt) => {
                        const checked = analyticalLayers.includes(layerOpt.id);
                        return (
                          <label
                            key={layerOpt.id}
                            title={layerOpt.description || layerOpt.label}
                            className={`flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-xs font-medium transition ${checked
                              ? "border-[#2c6671] bg-[#EFFBFD] text-[#2c6671]"
                              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                              }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAnalyticalLayer(layerOpt.id)}
                              className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                            />
                            <span className="truncate">{layerOpt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                    {activeCapabilities.layers.some((l) => l.showMore) && (
                      <button
                        type="button"
                        onClick={() => setShowMoreLayers((v) => !v)}
                        className="cursor-pointer text-[11px] font-semibold text-[#2c6671] hover:underline"
                      >
                        {showMoreLayers
                          ? "Show fewer layers"
                          : `+ Show ${activeCapabilities.layers.filter((l) => l.showMore).length} more layers`}
                      </button>
                    )}
                  </div>
                )}
                <div className="mt-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[10px] font-medium text-gray-500">
                      Raw Bands ({activeCapabilities.bands.length} · TIFF export)
                    </span>
                    {activeCapabilities.bands.some((b) => b.showMore) && (
                      <button
                        type="button"
                        onClick={() => setShowMoreBands((v) => !v)}
                        className="cursor-pointer text-[10px] font-semibold text-[#2c6671] hover:underline"
                      >
                        {showMoreBands
                          ? "Hide extra"
                          : `+ Show ${activeCapabilities.bands.filter((b) => b.showMore).length} more`}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(showMoreBands
                      ? activeCapabilities.bands
                      : activeCapabilities.bands.filter(
                          (b) => !b.showMore || analyticalLayers.includes(b.apiId || b.id),
                        )
                    ).map((band) => {
                      const bandToken = band.apiId || band.id;
                      const checked =
                        analyticalLayers.includes(bandToken) || analyticalLayers.includes(band.id);
                      return (
                        <button
                          key={bandToken}
                          type="button"
                          title={band.desc}
                          onClick={() => toggleAnalyticalLayer(bandToken)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition ${
                            checked
                              ? "border-[#2c6671] bg-[#2c6671] text-white"
                              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                          }`}
                        >
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: checked ? "#ffffff" : band.color }}
                          />
                          {band.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-gray-600">Format</label>
                  <select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value)}
                    className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                  >
                    {analyticalAllowedFormats.map((f) => (
                      <option key={f} value={f}>
                        {options.formatLabels?.[f] || f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-gray-600">
                    Resolution
                  </label>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                  >
                    {options.resolutions.map((r) => (
                      <option key={r} value={r}>
                        {options.resolutionLabels?.[r] || r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {resolution === "CUSTOM" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-gray-600">
                      Res X (meters)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={resx}
                      onChange={(e) => setResx(Number(e.target.value))}
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-gray-600">
                      Res Y (meters)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={resy}
                      onChange={(e) => setResy(Number(e.target.value))}
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-gray-600">CRS</label>
                  <select
                    value={crs}
                    onChange={(e) => setCrs(e.target.value)}
                    className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                  >
                    {options.crs.map((c) => (
                      <option key={c} value={c}>
                        {options.crsLabels?.[c] || c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-gray-600">
                    Mosaicking
                  </label>
                  <select
                    value={mosaicking}
                    onChange={(e) => setMosaicking(e.target.value)}
                    className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                  >
                    {options.mosaicking.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-1 text-xs text-gray-600">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeUserdata}
                    onChange={(e) => setIncludeUserdata(e.target.checked)}
                    className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                  />
                  <span>Include metadata (userdata)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={addDatamask}
                    onChange={(e) => setAddDatamask(e.target.checked)}
                    className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                  />
                  <span>Add datamask to raw output</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={clipExtraBands}
                    onChange={(e) => setClipExtraBands(e.target.checked)}
                    className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                  />
                  <span>Clip extra bands to AOI</span>
                </label>
              </div>
            </div>

            <div className="space-y-2.5">
              {(() => {
                const previewTargets = resolveAnalyticalPreviewTargets(analyticalLayers);
                const canPreview = previewTargets.length > 0;
                return (
                  <button
                    type="button"
                    onClick={() => void handleAnalyticalPreviewOnMap(previewTargets)}
                    disabled={previewLoading || !activeBbox || !canPreview}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2c6671] bg-[#EFFBFD] px-3 py-2 text-xs font-semibold text-[#2c6671] transition hover:bg-[#d8f3f7] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {previewLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {previewLoading
                        ? "Rendering Preview on Box..."
                        : canPreview
                          ? `Preview on Map (${previewTargets
                              .map((id) => getLayerLabel(id))
                              .join(" / ")})`
                          : "Preview unavailable (raw TIFF only)"}
                    </span>
                  </button>
                );
              })()}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDownloadAnalytics()}
                  disabled={downloadLoading || !activeBbox}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#2c6671] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#225059] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {downloadLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>{downloadLoading ? "Processing..." : "Download Raster"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={zipLoading || !activeBbox}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2c6671] bg-white px-3 py-2 text-xs font-semibold text-[#2c6671] transition hover:bg-[#EFFBFD] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {zipLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileArchive className="h-3.5 w-3.5" />
                  )}
                  <span>{zipLoading ? "Bundling..." : "Download ZIP"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: COMPARE (Copernicus Browser Style) */}
        {activeTab === "compare" && (
          <div className="space-y-4">
            {/* Quick Date / Month / Year Comparison Picker Card */}
            <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#2c6671] uppercase">
                  <Calendar className="h-3.5 w-3.5" />
                  Compare Across Time
                </span>
                <div className="inline-flex rounded-md border border-gray-200 bg-gray-100 p-0.5 text-[10px] font-semibold">
                  {(["date", "month", "year"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCompareGranularity(mode)}
                      className={`cursor-pointer rounded px-2 py-0.5 capitalize transition ${
                        compareGranularity === mode
                          ? "bg-white text-[#2c6671] shadow-xs"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { label: "-7D", unit: "days" as const, delta: -7, gran: "date" as const },
                    { label: "-1M", unit: "months" as const, delta: -1, gran: "month" as const },
                    { label: "-3M", unit: "months" as const, delta: -3, gran: "month" as const },
                    { label: "-6M", unit: "months" as const, delta: -6, gran: "month" as const },
                    { label: "-1Y", unit: "years" as const, delta: -1, gran: "year" as const },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        const base = compareDateB || visualizeDate || defaults.end;
                        setCompareGranularity(chip.gran);
                        setCompareDateA(shiftIsoDate(base, chip.unit, chip.delta));
                        setCompareYearMonth(base.slice(5, 7));
                      }}
                      className="cursor-pointer rounded border border-[#2c6671]/25 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#2c6671] hover:bg-[#EFFBFD]"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <select
                  value={analyticalCollection}
                  onChange={(e) => setAnalyticalCollection(e.target.value)}
                  aria-label="Collection for date comparison"
                  className="rounded border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-medium text-gray-700 outline-none focus:border-[#2c6671]"
                >
                  {options.collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {compareGranularity === "year" && (
                <div className="flex items-center justify-between rounded border border-gray-200 bg-white px-2.5 py-1.5 text-[11px]">
                  <span className="font-medium text-gray-600">Season / Month to Compare:</span>
                  <select
                    value={compareYearMonth}
                    onChange={(e) => setCompareYearMonth(e.target.value)}
                    className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-[#2c6671] outline-none"
                  >
                    {[
                      ["01", "Jan"],
                      ["02", "Feb"],
                      ["03", "Mar"],
                      ["04", "Apr"],
                      ["05", "May"],
                      ["06", "Jun"],
                      ["07", "Jul"],
                      ["08", "Aug"],
                      ["09", "Sep"],
                      ["10", "Oct"],
                      ["11", "Nov"],
                      ["12", "Dec"],
                    ].map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl} ({val})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px]">
                <label className="flex cursor-pointer items-center gap-1.5 font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={compareSameLayer}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setCompareSameLayer(next);
                      if (next) setCompareLayerA(compareLayerB);
                    }}
                    className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                  />
                  <span>Same layer/bands on both dates</span>
                </label>
                {visualizeMode === "custom" && compareSameLayer && (
                  <span className="font-mono text-[10px] font-semibold text-[#2c6671]">
                    RGB ({customBands.join("/")})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5 rounded-md border border-gray-200 bg-white p-2">
                  <span className="text-[10px] font-bold text-[#2c6671] uppercase">
                    Image A (Left)
                  </span>
                  {compareGranularity === "date" && (
                    <input
                      type="date"
                      value={compareDateA}
                      onChange={(e) => setCompareDateA(e.target.value)}
                      className="w-full rounded border border-gray-200 px-2 py-1 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                    />
                  )}
                  {compareGranularity === "month" && (
                    <input
                      type="month"
                      value={compareDateA.slice(0, 7)}
                      onChange={(e) => {
                        if (e.target.value) setCompareDateA(`${e.target.value}-01`);
                      }}
                      className="w-full rounded border border-gray-200 px-2 py-1 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                    />
                  )}
                  {compareGranularity === "year" && (
                    <select
                      value={compareDateA.slice(0, 4)}
                      onChange={(e) =>
                        setCompareDateA(`${e.target.value}-${compareYearMonth}-01`)
                      }
                      className="w-full rounded border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-800 outline-none focus:border-[#2c6671]"
                    >
                      {Array.from(
                        { length: Math.max(1, new Date().getFullYear() - 2015) },
                        (_, idx) => String(new Date().getFullYear() - idx),
                      ).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={compareSameLayer ? compareLayerB : compareLayerA}
                    disabled={compareSameLayer || (visualizeMode === "custom" && compareSameLayer)}
                    onChange={(e) => setCompareLayerA(e.target.value)}
                    className="w-full rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 outline-none focus:border-[#2c6671] disabled:bg-gray-50 disabled:text-gray-500"
                  >
                    {activeCapabilities.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 rounded-md border border-gray-200 bg-white p-2">
                  <span className="text-[10px] font-bold text-gray-700 uppercase">
                    Image B (Right)
                  </span>
                  {compareGranularity === "date" && (
                    <input
                      type="date"
                      value={compareDateB}
                      onChange={(e) => setCompareDateB(e.target.value)}
                      className="w-full rounded border border-gray-200 px-2 py-1 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                    />
                  )}
                  {compareGranularity === "month" && (
                    <input
                      type="month"
                      value={compareDateB.slice(0, 7)}
                      onChange={(e) => {
                        if (e.target.value) setCompareDateB(`${e.target.value}-01`);
                      }}
                      className="w-full rounded border border-gray-200 px-2 py-1 text-xs text-gray-800 outline-none focus:border-[#2c6671]"
                    />
                  )}
                  {compareGranularity === "year" && (
                    <select
                      value={compareDateB.slice(0, 4)}
                      onChange={(e) =>
                        setCompareDateB(`${e.target.value}-${compareYearMonth}-01`)
                      }
                      className="w-full rounded border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-800 outline-none focus:border-[#2c6671]"
                    >
                      {Array.from(
                        { length: Math.max(1, new Date().getFullYear() - 2015) },
                        (_, idx) => String(new Date().getFullYear() - idx),
                      ).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={compareLayerB}
                    disabled={visualizeMode === "custom" && compareSameLayer}
                    onChange={(e) => {
                      setCompareLayerB(e.target.value);
                      if (compareSameLayer) setCompareLayerA(e.target.value);
                    }}
                    className="w-full rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 outline-none focus:border-[#2c6671] disabled:bg-gray-50 disabled:text-gray-500"
                  >
                    {activeCapabilities.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCompareTwoDates}
                disabled={compareDatesLoading || !activeBbox}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#2c6671] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#225059] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {compareDatesLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                )}
                <span>
                  {compareDatesLoading
                    ? "Loading Images..."
                    : `Compare ${compareGranularity === "date" ? "Two Dates" : compareGranularity === "month" ? "Two Months" : "Two Years"}`}
                </span>
              </button>
            </div>

            {/* Copernicus-Style COMPARE Header & Effect Selector */}
            <div className="rounded-lg border border-gray-200 bg-white">
              <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold tracking-wide text-gray-900 uppercase">
                    COMPARE:
                  </span>
                  {compareItems.length > 0 && (
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#2c6671]">
                      <input
                        type="checkbox"
                        checked={compareActive}
                        onChange={(e) => setCompareActive(e.target.checked)}
                        className="accent-[#2c6671] h-3.5 w-3.5 rounded"
                      />
                      <span>Show on Map</span>
                    </label>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <label htmlFor="compare-effect" className="text-xs text-gray-600">
                    Effect:
                  </label>
                  <select
                    id="compare-effect"
                    value={compareEffect}
                    onChange={(e) => setCompareEffect(e.target.value as CopernicusCompareEffect)}
                    className="rounded border-b border-[#2c6671] bg-transparent px-1.5 py-0.5 text-xs font-semibold text-[#2c6671] outline-none"
                  >
                    <option value="split">Split</option>
                    <option value="opacity">Opacity</option>
                    <option value="difference">Difference</option>
                  </select>
                </div>
              </div>

              {/* Action Strip: Remove all | Swap | + Add Current */}
              <div className="grid grid-cols-3 divide-x divide-gray-200 border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={clearCompareItems}
                  disabled={compareItems.length === 0}
                  className="cursor-pointer py-2 text-center text-gray-600 underline-offset-2 hover:bg-gray-100 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Remove all
                </button>
                <button
                  type="button"
                  onClick={swapCompareItems}
                  disabled={compareItems.length < 2}
                  className="cursor-pointer py-2 text-center text-gray-600 underline-offset-2 hover:bg-gray-100 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Swap A ↔ B
                </button>
                <button
                  type="button"
                  onClick={handleAddCurrentVisualizeToCompare}
                  disabled={addingCurrentCompare || !aoiBbox}
                  className="flex cursor-pointer items-center justify-center gap-1 py-2 text-[#2c6671] hover:bg-[#EFFBFD] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Layer</span>
                </button>
              </div>

              {/* Difference Analytics Summary Banner */}
              {compareEffect === "difference" && compareItems.length >= 2 && (
                <div className="border-b border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs">
                  <div className="flex items-center justify-between font-semibold text-amber-900">
                    <span>Change Detection Difference</span>
                    {differenceResult ? (
                      <span className="rounded bg-amber-200/80 px-2 py-0.5 text-[11px] text-amber-950">
                        {differenceResult.changedPercent}% Changed
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-700">Computing diff...</span>
                    )}
                  </div>
                  {differenceResult && (
                    <div className="mt-1 flex items-center justify-between text-[11px] text-amber-800">
                      <span>Mean spectral shift: {differenceResult.meanDiffPercent}%</span>
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-2.5 w-2.5 rounded-xs bg-yellow-300" />
                        <span>Low</span>
                        <span className="inline-block h-2.5 w-2.5 rounded-xs bg-orange-500" />
                        <span className="inline-block h-2.5 w-2.5 rounded-xs bg-red-600" />
                        <span>High</span>
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Compare Items List */}
              <div className="divide-y divide-gray-100 p-2 space-y-2">
                {compareItems.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-500">
                    No images added for comparison yet. Pick two dates above and click{" "}
                    <span className="font-semibold text-[#2c6671]">Compare Two Dates</span>, or click{" "}
                    <span className="font-semibold text-[#2c6671]">Compare</span> on any scene in Search.
                  </div>
                ) : (
                  compareItems.map((item, idx) => {
                    const centerLon = ((item.bbox[0] + item.bbox[2]) / 2).toFixed(2);
                    const centerLat = ((item.bbox[1] + item.bbox[3]) / 2).toFixed(2);
                    return (
                      <div
                        key={item.uid}
                        className="flex gap-2.5 rounded-md border border-gray-200 bg-gray-50/70 p-2"
                      >
                        {/* Thumbnail + Delete/Reorder Overlay */}
                        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded border border-gray-200 bg-gray-900">
                          <img
                            src={item.url}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/55 px-1 py-0.5">
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => moveCompareItem(item.uid, "up")}
                                disabled={idx === 0}
                                title="Move up"
                                className="cursor-pointer rounded p-0.5 text-white hover:bg-white/20 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveCompareItem(item.uid, "down")}
                                disabled={idx === compareItems.length - 1}
                                title="Move down"
                                className="cursor-pointer rounded p-0.5 text-white hover:bg-white/20 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeCompareItem(item.uid)}
                              title="Remove from compare"
                              className="cursor-pointer rounded p-0.5 text-red-300 hover:bg-red-500/40 hover:text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        {/* Metadata + Slider Controls */}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-1">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-gray-900">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-gray-600">Date: {item.date}</p>
                              <p className="text-[11px] text-gray-500">
                                Lat/Lon: {centerLat}, {centerLon}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleCompareItemVisibility(item.uid)}
                                title={item.visible ? "Hide layer" : "Show layer"}
                                className="cursor-pointer rounded p-1 text-gray-600 hover:bg-gray-200"
                              >
                                {item.visible ? (
                                  <Eye className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5 text-gray-400" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={triggerCompareFocus}
                                title="Zoom map to comparison AOI"
                                className="cursor-pointer rounded p-1 text-[#2c6671] hover:bg-[#EFFBFD]"
                              >
                                <Crosshair className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Effect Slider: Per-item Min-Max Split position or Opacity */}
                          {compareEffect === "split" && (
                            <div className="flex items-center gap-2 pt-1">
                              <span className="shrink-0 text-[11px] text-gray-600">
                                Split position:
                              </span>
                              <DualRangeSlider
                                value={item.splitRange}
                                onChange={(range) => setCompareItemSplitRange(item.uid, range)}
                                ariaLabel={`Split position for ${item.title}`}
                              />
                              <span className="w-12 text-right text-[10px] font-semibold text-[#2c6671]">
                                {item.splitRange[0]}–{item.splitRange[1]}%
                              </span>
                            </div>
                          )}

                          {compareEffect === "opacity" && (
                            <div className="flex items-center gap-2 pt-1">
                              <span className="shrink-0 text-[11px] text-gray-600">Opacity:</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={Math.round(item.opacity * 100)}
                                onChange={(e) =>
                                  setCompareItemOpacity(item.uid, Number(e.target.value) / 100)
                                }
                                className="accent-[#2c6671] h-1.5 flex-1 cursor-pointer"
                              />
                              <span className="w-8 text-right text-[11px] font-semibold text-[#2c6671]">
                                {Math.round(item.opacity * 100)}%
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Side-by-Side Visual Difference Preview Box when >= 2 images exist */}
              {compareItems.length >= 2 && (
                <div className="border-t border-gray-200 bg-gray-50/70 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-gray-700">
                    <span>Side-by-Side Quick View</span>
                    <span className="text-[10px] font-normal text-gray-500">
                      {compareItems[0].date} vs {compareItems[1].date}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[compareItems[0], compareItems[1]].map((it, idx) => (
                      <div key={it.uid} className="overflow-hidden rounded border border-gray-200 bg-white">
                        <img
                          src={it.url}
                          alt={it.title}
                          className="h-24 w-full object-cover"
                        />
                        <div className="truncate px-2 py-1 text-[10px] font-medium text-gray-700">
                          {idx === 0 ? "Left" : "Right"}: {it.date} ({it.layer})
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
