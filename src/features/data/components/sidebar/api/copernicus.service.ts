import { apiClient } from "../../../../../api/apiClient";
import { decryptAESGCM } from "../../../../../utils/dataDecrypt";

export interface CopernicusLayerOption {
  id: string;
  label: string;
  kind?: string;
  bands?: string[];
  defaultFormat?: string;
  allowedFormats?: string[];
  defaultSampleType?: string;
  showMore?: boolean;
  description?: string;
}

export interface CopernicusBandOption {
  id: string;
  apiId?: string;
  label: string;
  desc: string;
  color: string;
  defaultFormat?: string;
  allowedFormats?: string[];
  showMore?: boolean;
}

export interface CopernicusCompositeOption {
  label: string;
  bands: [string, string, string];
}

export interface CopernicusCollectionCapabilities {
  collectionId: string;
  sensorLabel: string;
  layers: CopernicusLayerOption[];
  bands: CopernicusBandOption[];
  composites: CopernicusCompositeOption[];
  defaultRgb: [string, string, string];
  hasExplicitLayers?: boolean;
  fromSceneMetadata?: boolean;
}

export interface CopernicusOptions {
  defaultCollection?: string;
  collections: Array<{ id: string; label: string }>;
  layers: Array<{ id: string; label: string }>;
  collectionCapabilities?: Record<string, Partial<CopernicusCollectionCapabilities>>;
  formats: string[];
  formatLabels?: Record<string, string>;
  resolutions: string[];
  resolutionLabels?: Record<string, string>;
  crs: string[];
  crsLabels?: Record<string, string>;
  mosaicking: string[];
}

export interface CopernicusSearchPayload {
  bbox: [number, number, number, number];
  start_date: string;
  end_date: string;
  satellites: string[];
  layers: string[];
  format: string;
  resolution: string;
  crs: string;
  cloud_cover: number;
  limit: number;
}

export interface CopernicusSceneItem {
  id: string;
  name?: string;
  collection?: string;
  satellite?: string;
  datetime?: string;
  acquisition_date?: string;
  date?: string;
  cloud_cover?: number;
  bbox?: [number, number, number, number];
  geometry?: any;
  preview_url?: string;
  available_layers?: string[];
  available_bands?: string[];
  polarizations?: string[];
  properties?: Record<string, any>;
}

export interface CopernicusPreviewPayload {
  bbox: [number, number, number, number];
  start_date: string;
  end_date: string;
  layers: string[];
  crs?: string;
  cloud_cover?: number;
  collection?: string;
}

export interface CopernicusDownloadPayload {
  geojson?: {
    type: "Feature";
    geometry: {
      type: "Polygon" | "MultiPolygon";
      coordinates: number[][][] | number[][][][];
    };
  };
  bbox?: [number, number, number, number];
  start_date: string;
  end_date: string;
  start_time?: string;
  end_time?: string;
  collection: string;
  layers: string[];
  format: string;
  resolution: string;
  resx?: number;
  resy?: number;
  crs: string;
  cloud_cover: number;
  mosaicking?: string;
  include_userdata?: boolean;
  add_datamask_to_raw?: boolean;
  clip_extra_bands?: boolean;
}

export interface CopernicusZipPayload {
  bbox: [number, number, number, number];
  start_date: string;
  end_date: string;
  satellites: string[];
  layers: string[];
  format: string;
  resolution: string;
  crs: string;
  cloud_cover: number;
  limit: number;
}

const COLLECTION_LABELS: Record<string, string> = {
  "sentinel-2-l2a": "Sentinel-2 L2A",
  "sentinel-2-l1c": "Sentinel-2 L1C",
  "sentinel-1-grd": "Sentinel-1 GRD",
  "sentinel-3-olci": "Sentinel-3 OLCI",
  "sentinel-5p-l2": "Sentinel-5P L2",
};

const BAND_COLORS: Record<string, string> = {
  B01: "#60a5fa",
  B02: "#3b82f6",
  B03: "#22c55e",
  B04: "#ef4444",
  B05: "#f97316",
  B06: "#ea580c",
  B07: "#dc2626",
  B08: "#b91c1c",
  B8A: "#991b1b",
  B09: "#6366f1",
  B10: "#38bdf8",
  B11: "#a855f7",
  B12: "#7e22ce",
  AOT: "#94a3b8",
  SCL: "#0d9488",
  SNW: "#38bdf8",
  CLD: "#cbd5e1",
  CLP: "#94a3b8",
  CLM: "#64748b",
  VV: "#0284c7",
  VH: "#14b8a6",
  HH: "#6366f1",
  HV: "#a855f7",
  OA04: "#3b82f6",
  OA06: "#22c55e",
  OA08: "#ef4444",
  OA11: "#f97316",
  OA17: "#b91c1c",
  OA21: "#7f1d1d",
  NO2: "#ef4444",
};

const RAW_ALLOWED_FORMATS = ["TIFF_8BIT", "TIFF_16BIT", "TIFF_32BIT"];
const VISUALISED_ALLOWED_FORMATS = [
  "JPG",
  "PNG",
  "WEBP",
  "KMZ_JPG",
  "KMZ_PNG",
  "TIFF_8BIT",
  "TIFF_16BIT",
  "TIFF_32BIT",
  "JPG_GEOREF",
];

export const DEFAULT_COPERNICUS_OPTIONS: CopernicusOptions = {
  defaultCollection: "sentinel-2-l2a",
  collections: [
    { id: "sentinel-2-l2a", label: "Sentinel-2 L2A" },
    { id: "sentinel-1-grd", label: "Sentinel-1 GRD" },
    { id: "sentinel-3-olci", label: "Sentinel-3 OLCI" },
    { id: "sentinel-5p-l2", label: "Sentinel-5P L2" },
  ],
  layers: [
    { id: "true_color", label: "True Color" },
    { id: "false_color", label: "False color" },
    { id: "ndvi", label: "NDVI" },
    { id: "ndwi", label: "NDWI" },
  ],
  formats: ["JPG", "PNG", "WEBP", "TIFF_8BIT", "TIFF_16BIT", "TIFF_32BIT"],
  resolutions: ["LOW", "MEDIUM", "HIGH", "CUSTOM"],
  crs: ["EPSG:4326", "EPSG:3857", "UTM"],
  mosaicking: ["leastCC", "mostRecent", "leastRecent"],
};

export const SENTINEL_COLLECTION_CATALOG: Record<string, CopernicusCollectionCapabilities> = {
  "sentinel-2-l2a": {
    collectionId: "sentinel-2-l2a",
    sensorLabel: "Sentinel-2 L2A (MSI Optical)",
    layers: [
      { id: "true_color", label: "True Color", kind: "composite", bands: ["B04", "B03", "B02"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Natural RGB composite (B04, B03, B02)" },
      { id: "false_color", label: "False color", kind: "composite", bands: ["B08", "B04", "B03"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "False color infrared composite (B08, B04, B03)" },
      { id: "ndvi", label: "NDVI", kind: "index", bands: ["B04", "B08"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Normalized Difference Vegetation Index: (B08 - B04) / (B08 + B04)" },
      { id: "evi", label: "EVI", kind: "index", bands: ["B02", "B04", "B08"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Enhanced Vegetation Index" },
      { id: "barren_soil", label: "Barren Soil", kind: "composite", bands: ["B02", "B04", "B08", "B11"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Barren soil composite (B11, B08, B02)" },
      { id: "moisture_stress", label: "Moisture Stress", kind: "index", bands: ["B08", "B11"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Normalized Difference Stress Index: (B11 - B08) / (B08 + B11)" },
      { id: "moisture_index", label: "Moisture Index", kind: "index", bands: ["B8A", "B11"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Normalized Difference Moisture Index: (B8A - B11) / (B8A + B11)" },
      { id: "agriculture", label: "Agriculture", kind: "composite", bands: ["B11", "B08", "B02"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Agriculture false-color composite (B11, B08, B02)" },
      { id: "savi", label: "SAVI", kind: "index", bands: ["B04", "B08"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, description: "Soil Adjusted Vegetation Index (L = 0.5)" },
      { id: "highlight_optimized_natural_color", label: "Highlight Optimized Natural Color", kind: "composite", bands: ["B04", "B03", "B02"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, showMore: true, description: "Tone-mapped natural color composite" },
      { id: "ndwi", label: "NDWI", kind: "index", bands: ["B03", "B08"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, showMore: true, description: "Normalized Difference Water Index: (B03 - B08) / (B03 + B08)" },
      { id: "ndsi", label: "NDSI", kind: "index", bands: ["B03", "B11"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS, showMore: true, description: "Normalized Difference Snow Index: (B03 - B11) / (B03 + B11)" },
      { id: "swir", label: "SWIR", kind: "composite", bands: ["B12", "B8A", "B04"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, showMore: true, description: "Short-wave infrared composite (B12, B8A, B04)" },
      { id: "scene_classification", label: "Scene Classification", kind: "composite", bands: ["SCL"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS, showMore: true, description: "Sen2Cor Scene Classification map (SCL)" },
    ],
    bands: [
      { id: "B01", apiId: "b01", label: "B01", desc: "B01 (Coastal aerosol, 60m)", color: BAND_COLORS.B01, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B02", apiId: "b02", label: "B02", desc: "B02 (Blue, 10m)", color: BAND_COLORS.B02, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B03", apiId: "b03", label: "B03", desc: "B03 (Green, 10m)", color: BAND_COLORS.B03, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B04", apiId: "b04", label: "B04", desc: "B04 (Red, 10m)", color: BAND_COLORS.B04, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B05", apiId: "b05", label: "B05", desc: "B05 (Red Edge 1, 20m)", color: BAND_COLORS.B05, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B06", apiId: "b06", label: "B06", desc: "B06 (Red Edge 2, 20m)", color: BAND_COLORS.B06, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B07", apiId: "b07", label: "B07", desc: "B07 (Red Edge 3, 20m)", color: BAND_COLORS.B07, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B08", apiId: "b08", label: "B08", desc: "B08 (NIR, 10m)", color: BAND_COLORS.B08, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B8A", apiId: "b8a", label: "B8A", desc: "B8A (Narrow NIR, 20m)", color: BAND_COLORS.B8A, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B09", apiId: "b09", label: "B09", desc: "B09 (Water vapour, 60m)", color: BAND_COLORS.B09, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B11", apiId: "b11", label: "B11", desc: "B11 (SWIR 1, 20m)", color: BAND_COLORS.B11, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B12", apiId: "b12", label: "B12", desc: "B12 (SWIR 2, 20m)", color: BAND_COLORS.B12, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "AOT", apiId: "aot", label: "AOT", desc: "AOT (Aerosol Optical Thickness)", color: BAND_COLORS.AOT, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS, showMore: true },
      { id: "SCL", apiId: "scl", label: "SCL", desc: "SCL (Scene Classification)", color: BAND_COLORS.SCL, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS, showMore: true },
      { id: "SNW", apiId: "snw", label: "SNW", desc: "SNW (Snow probability)", color: BAND_COLORS.SNW, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS, showMore: true },
      { id: "CLD", apiId: "cld", label: "CLD", desc: "CLD (Cloud probability)", color: BAND_COLORS.CLD, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS, showMore: true },
      { id: "CLP", apiId: "clp", label: "CLP", desc: "CLP (Cloud probability s2cloudless)", color: BAND_COLORS.CLP, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS, showMore: true },
      { id: "CLM", apiId: "clm", label: "CLM", desc: "CLM (Cloud mask)", color: BAND_COLORS.CLM, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS, showMore: true },
    ],
    composites: [
      { label: "True Color (B04, B03, B02)", bands: ["B04", "B03", "B02"] },
      { label: "False color (B08, B04, B03)", bands: ["B08", "B04", "B03"] },
      { label: "Agriculture (B11, B08, B02)", bands: ["B11", "B08", "B02"] },
      { label: "SWIR (B12, B8A, B04)", bands: ["B12", "B8A", "B04"] },
    ],
    defaultRgb: ["B04", "B03", "B02"],
  },
  "sentinel-2-l1c": {
    collectionId: "sentinel-2-l1c",
    sensorLabel: "Sentinel-2 L1C (MSI TOA)",
    layers: [
      { id: "true_color", label: "True Color", kind: "composite", bands: ["B04", "B03", "B02"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS },
      { id: "false_color", label: "False color", kind: "composite", bands: ["B08", "B04", "B03"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS },
      { id: "ndvi", label: "NDVI", kind: "index", bands: ["B04", "B08"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS },
      { id: "ndwi", label: "NDWI", kind: "index", bands: ["B03", "B08"], defaultFormat: "TIFF_32BIT", allowedFormats: VISUALISED_ALLOWED_FORMATS },
      { id: "agriculture", label: "Agriculture", kind: "composite", bands: ["B11", "B08", "B02"], defaultFormat: "PNG", allowedFormats: VISUALISED_ALLOWED_FORMATS },
    ],
    bands: [
      { id: "B01", apiId: "b01", label: "B01", desc: "Aerosol · 60m", color: BAND_COLORS.B01, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B02", apiId: "b02", label: "B02", desc: "Blue · 10m", color: BAND_COLORS.B02, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B03", apiId: "b03", label: "B03", desc: "Green · 10m", color: BAND_COLORS.B03, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B04", apiId: "b04", label: "B04", desc: "Red · 10m", color: BAND_COLORS.B04, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B05", apiId: "b05", label: "B05", desc: "Red Edge 1 · 20m", color: BAND_COLORS.B05, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B06", apiId: "b06", label: "B06", desc: "Red Edge 2 · 20m", color: BAND_COLORS.B06, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B07", apiId: "b07", label: "B07", desc: "Red Edge 3 · 20m", color: BAND_COLORS.B07, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B08", apiId: "b08", label: "B08", desc: "NIR · 10m", color: BAND_COLORS.B08, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B8A", apiId: "b8a", label: "B8A", desc: "Narrow NIR · 20m", color: BAND_COLORS.B8A, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B09", apiId: "b09", label: "B09", desc: "Water vapour · 60m", color: BAND_COLORS.B09, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B10", apiId: "b10", label: "B10", desc: "Cirrus · 60m", color: BAND_COLORS.B10, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B11", apiId: "b11", label: "B11", desc: "SWIR 1 · 20m", color: BAND_COLORS.B11, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "B12", apiId: "b12", label: "B12", desc: "SWIR 2 · 20m", color: BAND_COLORS.B12, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
    ],
    composites: [
      { label: "True Color (B04, B03, B02)", bands: ["B04", "B03", "B02"] },
      { label: "False color (B08, B04, B03)", bands: ["B08", "B04", "B03"] },
      { label: "Agriculture (B11, B08, B02)", bands: ["B11", "B08", "B02"] },
    ],
    defaultRgb: ["B04", "B03", "B02"],
  },
  "sentinel-1-grd": {
    collectionId: "sentinel-1-grd",
    sensorLabel: "Sentinel-1 GRD (C-Band SAR)",
    layers: [
      {
        id: "vv_vh_composite",
        label: "VV/VH Dual-Pol Composite",
        kind: "composite",
        bands: ["VV", "VH"],
        defaultFormat: "PNG",
        allowedFormats: VISUALISED_ALLOWED_FORMATS,
        description: "Sentinel-1 IW VV/VH RGB composite",
      },
    ],
    bands: [
      { id: "VV", apiId: "vv", label: "VV", desc: "Sentinel-1 VV backscatter", color: BAND_COLORS.VV, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
      { id: "VH", apiId: "vh", label: "VH", desc: "Sentinel-1 VH backscatter", color: BAND_COLORS.VH, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
    ],
    composites: [
      { label: "SAR Dual-Pol RGB (VV, VH, VV)", bands: ["VV", "VH", "VV"] },
      { label: "Cross-Pol Ratio (VH, VV, VH)", bands: ["VH", "VV", "VH"] },
    ],
    defaultRgb: ["VV", "VH", "VV"],
  },
  "sentinel-3-olci": {
    collectionId: "sentinel-3-olci",
    sensorLabel: "Sentinel-3 OLCI (300m Optical)",
    layers: [
      {
        id: "olci_true_color",
        label: "OLCI True Color",
        kind: "composite",
        bands: ["Oa08", "Oa06", "Oa04"],
        defaultFormat: "PNG",
        allowedFormats: VISUALISED_ALLOWED_FORMATS,
        description: "Sentinel-3 OLCI True Color (Oa08, Oa06, Oa04)",
      },
    ],
    bands: [
      { id: "Oa08", apiId: "oa08", label: "Oa08", desc: "Sentinel-3 OLCI Band 08 (665 nm)", color: BAND_COLORS.OA08, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
    ],
    composites: [],
    defaultRgb: ["Oa08", "Oa08", "Oa08"],
  },
  "sentinel-5p-l2": {
    collectionId: "sentinel-5p-l2",
    sensorLabel: "Sentinel-5P TROPOMI (Atmospheric)",
    layers: [],
    bands: [
      { id: "NO2", apiId: "no2", label: "NO2", desc: "Sentinel-5P Tropospheric NO2 column", color: BAND_COLORS.NO2, defaultFormat: "TIFF_32BIT", allowedFormats: RAW_ALLOWED_FORMATS },
    ],
    composites: [],
    defaultRgb: ["NO2", "NO2", "NO2"],
  },
};

export function normalizeCollectionKey(collectionId?: string): string {
  const lower = String(collectionId || "sentinel-2-l2a").toLowerCase();
  if (lower.includes("sentinel-1") || lower.includes("grd") || lower.includes("_s1")) {
    return "sentinel-1-grd";
  }
  if (lower.includes("sentinel-3") || lower.includes("olci") || lower.includes("_s3")) {
    return "sentinel-3-olci";
  }
  if (lower.includes("sentinel-5") || lower.includes("5p") || lower.includes("tropomi")) {
    return "sentinel-5p-l2";
  }
  if (lower.includes("l1c")) {
    return "sentinel-2-l1c";
  }
  return "sentinel-2-l2a";
}

const KNOWN_BAND_PATTERN =
  /^(B0[1-9]|B1[0-2]|B8A|SCL|VV|VH|HH|HV|Oa\d{2}|NO2|CO|O3|CH4|SO2|HCHO|AER_AI)$/i;

export function extractSceneCapabilities(raw: any): {
  available_layers?: string[];
  available_bands?: string[];
  polarizations?: string[];
} {
  if (!raw || typeof raw !== "object") return {};
  const props = raw.properties && typeof raw.properties === "object" ? raw.properties : {};

  const toStringList = (val: any): string[] | undefined => {
    if (!Array.isArray(val) || val.length === 0) return undefined;
    const out = val
      .map((entry) => {
        if (typeof entry === "string") return entry.trim();
        if (entry && typeof entry === "object") {
          return String(entry.id || entry.name || entry.common_name || entry.value || "").trim();
        }
        return "";
      })
      .filter(Boolean);
    return out.length > 0 ? Array.from(new Set(out)) : undefined;
  };

  const available_layers =
    toStringList(raw.available_layers) ||
    toStringList(props.available_layers) ||
    toStringList(raw.layers) ||
    toStringList(props.layers);

  const rawPolarizations =
    toStringList(raw.polarizations) ||
    toStringList(props["sar:polarizations"]) ||
    toStringList(props.polarizations);
  const polarizations = rawPolarizations?.map((p) => p.toUpperCase());

  let available_bands =
    toStringList(raw.available_bands) ||
    toStringList(props.available_bands) ||
    toStringList(raw.bands) ||
    toStringList(props["eo:bands"]) ||
    toStringList(props.bands);

  if (!available_bands && raw.assets && typeof raw.assets === "object") {
    const assetBands = Object.keys(raw.assets).filter((k) => KNOWN_BAND_PATTERN.test(k));
    if (assetBands.length > 0) {
      available_bands = assetBands;
    }
  }

  return {
    ...(available_layers ? { available_layers } : {}),
    ...(available_bands ? { available_bands } : {}),
    ...(polarizations ? { polarizations } : {}),
  };
}

export function resolveAvailableForImage(
  collectionId: string,
  scene?: {
    collection?: string;
    available_layers?: string[];
    available_bands?: string[];
    availableLayers?: string[];
    availableBands?: string[];
    polarizations?: string[];
    properties?: Record<string, any>;
  } | null,
  options?: CopernicusOptions | null,
): CopernicusCollectionCapabilities {
  const effectiveCollection = scene?.collection || collectionId || "sentinel-2-l2a";
  const key = normalizeCollectionKey(effectiveCollection);
  const baseCatalog = SENTINEL_COLLECTION_CATALOG[key] || SENTINEL_COLLECTION_CATALOG["sentinel-2-l2a"];
  const optionOverride =
    options?.collectionCapabilities?.[effectiveCollection] ||
    options?.collectionCapabilities?.[key];

  let layers: CopernicusLayerOption[] = optionOverride?.hasExplicitLayers
    ? optionOverride.layers || []
    : optionOverride?.layers && optionOverride.layers.length > 0
      ? optionOverride.layers
      : baseCatalog.layers;

  let bands: CopernicusBandOption[] =
    optionOverride?.bands && optionOverride.bands.length > 0
      ? optionOverride.bands
      : baseCatalog.bands;

  let composites: CopernicusCompositeOption[] =
    optionOverride?.composites && optionOverride.composites.length > 0
      ? optionOverride.composites
      : baseCatalog.composites;

  let fromSceneMetadata = false;

  const sceneLayers =
    scene?.available_layers || scene?.availableLayers || extractSceneCapabilities(scene).available_layers;
  const sceneBands =
    scene?.available_bands || scene?.availableBands || extractSceneCapabilities(scene).available_bands;
  const scenePols = scene?.polarizations || extractSceneCapabilities(scene).polarizations;

  // Narrow bands & layers by SAR polarizations when present on a Sentinel-1 scene
  if (scenePols && scenePols.length > 0) {
    fromSceneMetadata = true;
    const polSet = new Set(scenePols.map((p) => p.toUpperCase()));
    const filteredBands = bands.filter((b) => polSet.has(b.id.toUpperCase()));
    if (filteredBands.length > 0) {
      bands = filteredBands;
    }

    const polBandIds = (["VV", "VH", "HH", "HV"] as const).filter((pol) => polSet.has(pol));
    const filteredLayers = layers.filter((l) => {
      const id = l.id.toUpperCase();
      if (id === "VV" || id === "VH" || id === "HH" || id === "HV") {
        return polSet.has(id);
      }
      return true;
    });
    if (filteredLayers.length > 0 || polBandIds.length > 0) {
      layers = filteredLayers;
    }
  }

  // Narrow bands when explicit scene band list exists
  if (sceneBands && sceneBands.length > 0) {
    fromSceneMetadata = true;
    const bandMap = new Map(bands.map((b) => [b.id.toUpperCase(), b]));
    const matched: CopernicusBandOption[] = [];
    for (const rawId of sceneBands) {
      const norm = rawId.trim().toUpperCase();
      const existing = bandMap.get(norm);
      if (existing) {
        matched.push(existing);
      } else {
        matched.push({
          id: rawId.trim(),
          label: rawId.trim(),
          desc: "Scene band",
          color: "#2c6671",
        });
      }
    }
    if (matched.length > 0) {
      bands = matched;
    }
  }

  // Narrow layers when explicit scene layer list exists
  if (sceneLayers && sceneLayers.length > 0) {
    fromSceneMetadata = true;
    const layerMap = new Map(layers.map((l) => [l.id.toLowerCase(), l]));
    const matchedLayers: CopernicusLayerOption[] = [];
    for (const rawId of sceneLayers) {
      const norm = rawId.trim().toLowerCase();
      const existing = layerMap.get(norm);
      if (existing) {
        matchedLayers.push(existing);
      } else {
        matchedLayers.push({
          id: rawId.trim(),
          label: rawId.trim().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        });
      }
    }
    if (matchedLayers.length > 0) {
      layers = matchedLayers;
    }
  }

  const availableBandIds = new Set(bands.map((b) => b.id.toUpperCase()));
  composites = composites.filter((c) =>
    c.bands.every((b) => availableBandIds.has(b.toUpperCase())),
  );

  const validBandId = (candidate: string) =>
    bands.find((b) => b.id.toUpperCase() === candidate.toUpperCase())?.id;

  const fallbackBand = bands[0]?.id || baseCatalog.defaultRgb[0];
  const defaultRgb: [string, string, string] = composites[0]?.bands || [
    validBandId(baseCatalog.defaultRgb[0]) || fallbackBand,
    validBandId(baseCatalog.defaultRgb[1]) || bands[1]?.id || fallbackBand,
    validBandId(baseCatalog.defaultRgb[2]) || bands[2]?.id || fallbackBand,
  ];

  return {
    collectionId: key,
    sensorLabel: baseCatalog.sensorLabel,
    layers,
    bands,
    composites,
    defaultRgb,
    fromSceneMetadata,
  };
}

export type CopernicusCompareGranularity = "date" | "month" | "year";

export function shiftIsoDate(
  dateStr: string,
  unit: "days" | "months" | "years",
  delta: number,
): string {
  const match = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  if (unit === "days") {
    const dt = new Date(Date.UTC(year, month, day + delta));
    return dt.toISOString().slice(0, 10);
  }

  const targetMonthIndex =
    unit === "months" ? month + delta : month;
  const targetYear =
    unit === "years" ? year + delta : year;

  // Clamp day to target month length (e.g. Jan 31 -> Feb 28/29, leap Feb 29 -> Feb 28)
  const probe = new Date(Date.UTC(targetYear, targetMonthIndex, 1));
  const resolvedYear = probe.getUTCFullYear();
  const resolvedMonth = probe.getUTCMonth();
  const maxDay = new Date(Date.UTC(resolvedYear, resolvedMonth + 1, 0)).getUTCDate();
  const resolvedDay = Math.min(day, maxDay);

  return new Date(Date.UTC(resolvedYear, resolvedMonth, resolvedDay)).toISOString().slice(0, 10);
}

export function getComparisonDateRange(
  value: string,
  granularity: CopernicusCompareGranularity,
  anchorMonthDay?: string,
): { start_date: string; end_date: string; label: string } {
  const todayIso = new Date().toISOString().slice(0, 10);

  if (granularity === "month") {
    const mMatch = String(value || "").match(/^(\d{4})-(\d{2})/);
    const y = mMatch ? Number(mMatch[1]) : Number(todayIso.slice(0, 4));
    const m = mMatch ? Number(mMatch[2]) : Number(todayIso.slice(5, 7));
    const start_date = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const end_date = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return {
      start_date,
      end_date,
      label: `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`,
    };
  }

  if (granularity === "year") {
    const yMatch = String(value || "").match(/^(\d{4})/);
    const y = yMatch ? Number(yMatch[1]) : Number(todayIso.slice(0, 4));
    const anchorMatch = String(anchorMonthDay || todayIso).match(/^\d{4}-(\d{2})/);
    const m = anchorMatch ? Number(anchorMatch[1]) : Number(todayIso.slice(5, 7));
    const start_date = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const end_date = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return {
      start_date,
      end_date,
      label: `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`,
    };
  }

  // Exact Date mode: use a +/-2 day revisit window starting on the chosen date
  const cleanDate = /^\d{4}-\d{2}-\d{2}/.test(String(value || ""))
    ? String(value).slice(0, 10)
    : todayIso;
  return {
    start_date: cleanDate,
    end_date: shiftIsoDate(cleanDate, "days", 2),
    label: cleanDate,
  };
}

async function maybeDecryptJson(raw: any, token?: string): Promise<any> {
  if (!raw || typeof raw !== "object") return raw;
  if (typeof raw.data === "string" && token) {
    try {
      const decrypted = await decryptAESGCM(raw.data, token);
      return decrypted?.data ?? decrypted;
    } catch {
      return raw;
    }
  }
  return raw?.data ?? raw;
}

function normalizeCollectionList(rawList: any): Array<{ id: string; label: string }> {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return DEFAULT_COPERNICUS_OPTIONS.collections;
  }
  return rawList.map((item) => {
    if (typeof item === "string") {
      return { id: item, label: item.toUpperCase() };
    }
    const id = String(item.id || item.value || item.name || "");
    const label = String(item.label || item.name || id);
    return { id, label };
  });
}

function normalizeLayerList(rawList: any): Array<{ id: string; label: string }> {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return DEFAULT_COPERNICUS_OPTIONS.layers;
  }
  return rawList.map((item) => {
    if (typeof item === "string") {
      return { id: item, label: item.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
    }
    const id = String(item.id || item.value || item.name || "");
    const label = String(item.label || item.name || id);
    return { id, label };
  });
}

/**
 * Maps collection IDs like "sentinel-2-l2a" to satellite search identifiers like "sentinel-2".
 */
export function collectionToSatellite(collectionId: string): string {
  const lower = collectionId.toLowerCase();
  if (lower.startsWith("sentinel-2")) return "sentinel-2";
  if (lower.startsWith("sentinel-1")) return "sentinel-1";
  if (lower.startsWith("sentinel-3")) return "sentinel-3";
  if (lower.startsWith("sentinel-5p")) return "sentinel-5p";
  return collectionId;
}

function mapApiVisualisedLayer(item: any): CopernicusLayerOption {
  if (typeof item === "string") {
    return {
      id: item,
      label: item.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    };
  }
  const id = String(item.id || item.value || item.name || "");
  return {
    id,
    label: String(item.label || item.name || id),
    kind: typeof item.kind === "string" ? item.kind : undefined,
    bands: Array.isArray(item.bands) ? item.bands.map(String) : undefined,
    defaultFormat: typeof item.default_format === "string" ? item.default_format : undefined,
    allowedFormats: Array.isArray(item.allowed_formats)
      ? item.allowed_formats.map(String)
      : undefined,
    defaultSampleType:
      typeof item.default_sample_type === "string" ? item.default_sample_type : undefined,
    showMore: typeof item.show_more === "boolean" ? item.show_more : undefined,
    description: typeof item.description === "string" ? item.description : undefined,
  };
}

function mapApiRawBand(item: any): CopernicusBandOption {
  if (typeof item === "string") {
    const code = item.toUpperCase();
    return {
      id: item,
      apiId: item.toLowerCase(),
      label: item,
      desc: "Collection band",
      color: BAND_COLORS[code] || "#2c6671",
      defaultFormat: "TIFF_32BIT",
      allowedFormats: RAW_ALLOWED_FORMATS,
    };
  }
  const apiId = String(item.id || item.value || item.name || "");
  const bandCode = String(item.bands?.[0] || item.name || item.label || apiId);
  return {
    id: bandCode,
    apiId,
    label: String(item.name || item.label || bandCode),
    desc: String(item.description || item.desc || "Collection band"),
    color: String(item.color || BAND_COLORS[bandCode.toUpperCase()] || "#2c6671"),
    defaultFormat: typeof item.default_format === "string" ? item.default_format : "TIFF_32BIT",
    allowedFormats: Array.isArray(item.allowed_formats)
      ? item.allowed_formats.map(String)
      : RAW_ALLOWED_FORMATS,
    showMore: typeof item.show_more === "boolean" ? item.show_more : undefined,
  };
}

function deriveCompositesFromApi(
  visLayers: CopernicusLayerOption[],
  rawBands: CopernicusBandOption[],
): CopernicusCompositeOption[] {
  const validCodes = new Set(rawBands.map((b) => b.id.toUpperCase()));
  const out: CopernicusCompositeOption[] = [];
  const seen = new Set<string>();

  for (const vis of visLayers) {
    if (vis.kind !== "composite" || !vis.bands || vis.bands.length < 2) continue;
    let tuple: [string, string, string] | null = null;
    if (vis.bands.length === 2 && vis.bands.every((b) => validCodes.has(b.toUpperCase()))) {
      tuple = [vis.bands[0], vis.bands[1], vis.bands[0]];
    } else if (vis.bands.length >= 3) {
      const candidate: [string, string, string] = [vis.bands[0], vis.bands[1], vis.bands[2]];
      if (candidate.every((b) => validCodes.has(b.toUpperCase()))) {
        tuple = candidate;
      }
    }
    if (tuple) {
      const key = tuple.join(",");
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ label: `${vis.label} (${tuple.join(", ")})`, bands: tuple });
      }
    }
  }
  return out;
}

export async function getCopernicusOptions(token?: string): Promise<CopernicusOptions> {
  const response = await apiClient.get("/analytics/options/");
  const payload = await maybeDecryptJson(response.data, token);
  const src = payload?.options || payload || {};

  const collectionCapabilities: Record<string, Partial<CopernicusCollectionCapabilities>> = {};
  const rawCaps = src.collection_capabilities || src.capabilities_by_collection || {};
  const layersByCol = src.layers_by_collection || {};
  const bandsByCol = src.bands_by_collection || {};

  let parsedCollections: Array<{ id: string; label: string }> = [];
  const flatVisLayers: CopernicusLayerOption[] = [];
  const rawCollections = src.collections || src.satellites;

  if (rawCollections && !Array.isArray(rawCollections) && typeof rawCollections === "object") {
    for (const [cid, colObj] of Object.entries(rawCollections as Record<string, any>)) {
      parsedCollections.push({
        id: cid,
        label: COLLECTION_LABELS[cid] || cid.toUpperCase(),
      });
      if (colObj && typeof colObj === "object") {
        const hasVis = Array.isArray(colObj.visualised);
        const visLayers = hasVis ? colObj.visualised.map(mapApiVisualisedLayer) : [];
        const rawBands = Array.isArray(colObj.raw) ? colObj.raw.map(mapApiRawBand) : [];
        const composites = deriveCompositesFromApi(visLayers, rawBands);

        for (const v of visLayers) {
          if (!flatVisLayers.some((existing) => existing.id === v.id)) {
            flatVisLayers.push(v);
          }
        }

        collectionCapabilities[cid] = {
          hasExplicitLayers: hasVis,
          layers: visLayers,
          ...(rawBands.length > 0 ? { bands: rawBands } : {}),
          ...(composites.length > 0 ? { composites } : {}),
        };
      }
    }
  } else {
    parsedCollections = normalizeCollectionList(rawCollections);
    if (Array.isArray(rawCollections)) {
      for (const c of rawCollections) {
        if (c && typeof c === "object") {
          const cid = String(c.id || c.value || c.name || "");
          if (!cid) continue;
          const cLayers = Array.isArray(c.layers) ? c.layers.map(mapApiVisualisedLayer) : undefined;
          const cBands = Array.isArray(c.bands) ? c.bands.map(mapApiRawBand) : undefined;
          if (cLayers || cBands) {
            collectionCapabilities[cid] = {
              ...(cLayers ? { hasExplicitLayers: true, layers: cLayers } : {}),
              ...(cBands ? { bands: cBands } : {}),
            };
          }
        }
      }
    }
  }

  for (const [cid, list] of Object.entries(layersByCol)) {
    if (Array.isArray(list) && list.length > 0) {
      collectionCapabilities[cid] = {
        ...collectionCapabilities[cid],
        hasExplicitLayers: true,
        layers: list.map(mapApiVisualisedLayer),
      };
    }
  }

  for (const [cid, list] of Object.entries(bandsByCol)) {
    if (Array.isArray(list) && list.length > 0) {
      collectionCapabilities[cid] = {
        ...collectionCapabilities[cid],
        bands: list.map(mapApiRawBand),
      };
    }
  }

  if (rawCaps && typeof rawCaps === "object") {
    for (const [cid, cap] of Object.entries(rawCaps as Record<string, any>)) {
      if (cap && typeof cap === "object") {
        collectionCapabilities[cid] = {
          ...collectionCapabilities[cid],
          ...(Array.isArray(cap.layers)
            ? { hasExplicitLayers: true, layers: cap.layers.map(mapApiVisualisedLayer) }
            : {}),
          ...(Array.isArray(cap.bands) ? { bands: cap.bands.map(mapApiRawBand) } : {}),
        };
      }
    }
  }

  // Parse formats (object map or array)
  let formats = DEFAULT_COPERNICUS_OPTIONS.formats;
  let formatLabels: Record<string, string> | undefined;
  if (Array.isArray(src.formats) && src.formats.length > 0) {
    formats = src.formats;
  } else if (src.formats && typeof src.formats === "object") {
    const keys = Object.keys(src.formats);
    if (keys.length > 0) {
      formats = keys;
      formatLabels = Object.fromEntries(
        keys.map((k) => [k, String((src.formats as any)[k]?.label || k)]),
      );
    }
  }

  // Parse resolutions (resolution_presets object or resolutions array)
  let resolutions = DEFAULT_COPERNICUS_OPTIONS.resolutions;
  let resolutionLabels: Record<string, string> | undefined;
  if (Array.isArray(src.resolutions) && src.resolutions.length > 0) {
    resolutions = src.resolutions;
  } else if (src.resolution_presets && typeof src.resolution_presets === "object") {
    const keys = Object.keys(src.resolution_presets);
    if (keys.length > 0) {
      resolutions = keys;
      resolutionLabels = Object.fromEntries(
        keys.map((k) => [k, String((src.resolution_presets as any)[k]?.label || k)]),
      );
    }
  }

  // Parse CRS options (crs_options object or crs array)
  let crs = DEFAULT_COPERNICUS_OPTIONS.crs;
  let crsLabels: Record<string, string> | undefined;
  if (Array.isArray(src.crs) && src.crs.length > 0) {
    crs = src.crs;
  } else if (src.crs_options && typeof src.crs_options === "object") {
    const keys = Object.keys(src.crs_options);
    if (keys.length > 0) {
      crs = keys;
      crsLabels = Object.fromEntries(
        keys.map((k) => [k, String((src.crs_options as any)[k]?.label || k)]),
      );
    }
  }

  const rawMosaicking = src.mosaicking_orders || src.mosaicking;
  const mosaicking =
    Array.isArray(rawMosaicking) && rawMosaicking.length > 0
      ? rawMosaicking
      : DEFAULT_COPERNICUS_OPTIONS.mosaicking;

  return {
    ...(typeof src.default_collection === "string"
      ? { defaultCollection: src.default_collection }
      : {}),
    collections:
      parsedCollections.length > 0 ? parsedCollections : DEFAULT_COPERNICUS_OPTIONS.collections,
    layers:
      flatVisLayers.length > 0
        ? flatVisLayers
        : normalizeLayerList(src.layers || src.bands),
    ...(Object.keys(collectionCapabilities).length > 0 ? { collectionCapabilities } : {}),
    formats,
    ...(formatLabels ? { formatLabels } : {}),
    resolutions,
    ...(resolutionLabels ? { resolutionLabels } : {}),
    crs,
    ...(crsLabels ? { crsLabels } : {}),
    mosaicking,
  };
}

export async function searchCopernicusScenes(
  payload: CopernicusSearchPayload,
  token?: string,
): Promise<CopernicusSceneItem[]> {
  const response = await apiClient.post("/analytics/search/", payload);
  const parsed = await maybeDecryptJson(response.data, token);

  const rawItems =
    parsed?.features ||
    parsed?.results ||
    parsed?.scenes ||
    parsed?.items ||
    (Array.isArray(parsed) ? parsed : []);

  if (!Array.isArray(rawItems)) return [];

  return rawItems.map((item: any, idx: number): CopernicusSceneItem => {
    const props = item?.properties || {};
    const caps = extractSceneCapabilities(item);
    return {
      id: String(item?.id || item?.scene_id || props.id || `scene-${idx + 1}`),
      name: item?.name || props.name || item?.id || props.productIdentifier,
      collection:
        item?.collection || props.collection || item?.satellite || props.platform || "sentinel-2",
      satellite: item?.satellite || props.platform || props.constellation,
      datetime:
        item?.datetime || item?.acquisition_date || item?.date || props.datetime || props.acquired,
      cloud_cover:
        typeof item?.cloud_cover === "number"
          ? item.cloud_cover
          : typeof props["eo:cloud_cover"] === "number"
            ? props["eo:cloud_cover"]
            : typeof props.cloudCover === "number"
              ? props.cloudCover
              : undefined,
      bbox: Array.isArray(item?.bbox) && item.bbox.length >= 4 ? item.bbox : undefined,
      geometry: item?.geometry,
      preview_url: item?.preview_url || props.preview_url || props.thumbnail,
      ...caps,
      properties: props,
    };
  });
}

function extractFilenameFromHeaders(
  headers: Record<string, any> | undefined,
  fallback: string,
): string {
  const disposition = headers?.["content-disposition"] || headers?.["Content-Disposition"];
  if (typeof disposition === "string") {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    if (match?.[1]) {
      return decodeURIComponent(match[1].trim());
    }
  }
  return fallback;
}

/**
 * Normalizes arraybuffer responses that might be either raw binary media (PNG/TIFF/ZIP)
 * or JSON (possibly encrypted with AES-GCM).
 */
async function parseBinaryOrJsonResponse(
  data: ArrayBuffer,
  contentType: string | undefined,
  token?: string,
): Promise<{ blob?: Blob; json?: any }> {
  const typeLower = (contentType || "").toLowerCase();

  // Check if content-type is JSON/text or starts with '{' / '['
  const bytes = new Uint8Array(data);
  const firstChar = bytes.length > 0 ? String.fromCharCode(bytes[0]) : "";
  const looksLikeJson =
    typeLower.includes("application/json") ||
    typeLower.includes("text/") ||
    firstChar === "{" ||
    firstChar === "[";

  if (looksLikeJson) {
    const text = new TextDecoder().decode(data);
    try {
      const parsed = JSON.parse(text);
      const decrypted = await maybeDecryptJson(parsed, token);
      return { json: decrypted };
    } catch {
      // Not valid JSON; treat as binary blob below
    }
  }

  return {
    blob: new Blob([data], { type: contentType || "application/octet-stream" }),
  };
}

async function rethrowDecodedAxiosError(err: any, token?: string): Promise<never> {
  const raw = err?.response?.data;
  const isArrayBuf =
    raw instanceof ArrayBuffer ||
    Object.prototype.toString.call(raw) === "[object ArrayBuffer]";
  if (raw && (isArrayBuf || ArrayBuffer.isView(raw))) {
    try {
      const bytes = isArrayBuf
        ? new Uint8Array(raw as ArrayBuffer)
        : new Uint8Array(
            (raw as ArrayBufferView).buffer,
            (raw as ArrayBufferView).byteOffset,
            (raw as ArrayBufferView).byteLength,
          );
      const text = new TextDecoder().decode(bytes);
      if (text.trim()) {
        try {
          const parsed = JSON.parse(text);
          const decrypted = await maybeDecryptJson(parsed, token);
          const msg =
            decrypted?.message ||
            decrypted?.detail ||
            decrypted?.error ||
            parsed?.message ||
            parsed?.detail;
          if (msg) {
            err.response.data = decrypted || parsed;
            err.message = String(msg);
          }
        } catch {
          err.message = text.slice(0, 300);
        }
      }
    } catch {
      // Keep original Axios error
    }
  }
  throw err;
}

export async function previewCopernicusImagery(
  payload: CopernicusPreviewPayload,
  token?: string,
): Promise<{ objectUrl: string; isObjectUrl: boolean }> {
  const response = await apiClient
    .post("/analytics/preview/", payload, {
      responseType: "arraybuffer",
    })
    .catch((err) => rethrowDecodedAxiosError(err, token));

  const { blob, json } = await parseBinaryOrJsonResponse(
    response.data,
    response.headers?.["content-type"],
    token,
  );

  if (blob && blob.size > 0) {
    const imageBlob =
      blob.type === "application/octet-stream"
        ? new Blob([blob], { type: "image/png" })
        : blob;
    return {
      objectUrl: URL.createObjectURL(imageBlob),
      isObjectUrl: true,
    };
  }

  const remoteUrl =
    json?.image_url || json?.preview_url || json?.url || json?.data?.image_url || json?.data?.url;
  if (typeof remoteUrl === "string" && remoteUrl.trim()) {
    return { objectUrl: remoteUrl.trim(), isObjectUrl: false };
  }

  const base64 = json?.image_base64 || json?.base64 || json?.image;
  if (typeof base64 === "string" && base64.trim()) {
    const dataUri = base64.startsWith("data:")
      ? base64
      : `data:image/png;base64,${base64}`;
    return { objectUrl: dataUri, isObjectUrl: false };
  }

  throw new Error(json?.message || "No preview image returned from Copernicus Analytics.");
}

export async function fetchCopernicusScenePreview(
  sceneId: string,
  params: {
    bbox: [number, number, number, number];
    start_date: string;
    end_date: string;
    layers: string;
    format?: string;
    collection?: string;
  },
  token?: string,
): Promise<{ objectUrl: string; isObjectUrl: boolean }> {
  const response = await apiClient
    .get(`/analytics/${encodeURIComponent(sceneId)}/`, {
      params: {
        bbox: params.bbox.join(","),
        start_date: params.start_date,
        end_date: params.end_date,
        layers: params.layers,
        format: params.format || "PNG",
        ...(params.collection ? { collection: params.collection } : {}),
      },
      responseType: "arraybuffer",
    })
    .catch((err) => rethrowDecodedAxiosError(err, token));

  const { blob, json } = await parseBinaryOrJsonResponse(
    response.data,
    response.headers?.["content-type"],
    token,
  );

  if (blob && blob.size > 0) {
    const imageBlob =
      blob.type === "application/octet-stream"
        ? new Blob([blob], { type: "image/png" })
        : blob;
    return {
      objectUrl: URL.createObjectURL(imageBlob),
      isObjectUrl: true,
    };
  }

  const remoteUrl = json?.image_url || json?.preview_url || json?.url;
  if (typeof remoteUrl === "string" && remoteUrl.trim()) {
    return { objectUrl: remoteUrl.trim(), isObjectUrl: false };
  }

  const base64 = json?.image_base64 || json?.base64 || json?.image;
  if (typeof base64 === "string" && base64.trim()) {
    const dataUri = base64.startsWith("data:")
      ? base64
      : `data:image/png;base64,${base64}`;
    return { objectUrl: dataUri, isObjectUrl: false };
  }

  throw new Error(json?.message || "Unable to fetch scene preview image.");
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function adjustFilenameByContentType(
  filename: string,
  contentType: string | undefined,
): string {
  const lowerType = (contentType || "").toLowerCase();
  const base = filename.replace(/\.[^.]+$/, "");
  if (lowerType.includes("application/zip") || lowerType.includes("x-zip")) {
    return `${base}.zip`;
  }
  if (lowerType.includes("application/x-tar") || lowerType.includes("tar")) {
    return `${base}.tar`;
  }
  if (lowerType.includes("image/tiff") || lowerType.includes("geotiff")) {
    return `${base}.tif`;
  }
  if (lowerType.includes("image/png")) {
    return `${base}.png`;
  }
  if (lowerType.includes("image/jpeg")) {
    return `${base}.jpg`;
  }
  return filename;
}

export async function downloadCopernicusAnalytics(
  payload: CopernicusDownloadPayload,
  fallbackFilename: string,
  token?: string,
): Promise<string> {
  const response = await apiClient
    .post("/analytics/", payload, {
      responseType: "arraybuffer",
    })
    .catch((err) => rethrowDecodedAxiosError(err, token));

  const contentType = response.headers?.["content-type"];
  const { blob, json } = await parseBinaryOrJsonResponse(
    response.data,
    contentType,
    token,
  );

  if (blob && blob.size > 0) {
    const defaultName = adjustFilenameByContentType(fallbackFilename, contentType);
    const filename = extractFilenameFromHeaders(response.headers, defaultName);
    triggerBrowserDownload(blob, filename);
    return filename;
  }

  const downloadUrl = json?.download_url || json?.url || json?.file_url;
  if (typeof downloadUrl === "string" && downloadUrl.trim()) {
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
    return fallbackFilename;
  }

  if (json?.success === false || json?.message || json?.detail || json?.error) {
    throw new Error(json.message || json.detail || json.error || "Analytics download failed.");
  }

  throw new Error("No downloadable raster returned by Copernicus Analytics.");
}

export async function downloadCopernicusZip(
  payload: CopernicusZipPayload,
  fallbackFilename: string,
  token?: string,
): Promise<string> {
  const response = await apiClient
    .post("/analytics/zip/", payload, {
      responseType: "arraybuffer",
    })
    .catch((err) => rethrowDecodedAxiosError(err, token));

  const contentType = response.headers?.["content-type"];
  const { blob, json } = await parseBinaryOrJsonResponse(
    response.data,
    contentType,
    token,
  );

  if (blob && blob.size > 0) {
    const filename = extractFilenameFromHeaders(response.headers, fallbackFilename);
    triggerBrowserDownload(blob, filename);
    return filename;
  }

  const downloadUrl = json?.download_url || json?.zip_url || json?.url;
  if (typeof downloadUrl === "string" && downloadUrl.trim()) {
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
    return fallbackFilename;
  }

  if (json?.success === false || json?.message || json?.detail || json?.error) {
    throw new Error(json.message || json.detail || json.error || "Batch ZIP download failed.");
  }

  throw new Error("No ZIP archive returned by Copernicus Analytics.");
}
