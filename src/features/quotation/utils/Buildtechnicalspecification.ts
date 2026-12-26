import { getSpectralProcessing } from "../Shared/Product";
import { getTechspecFamily } from "./techspecImages";

export const STANDARD_SWATH = "Swath: Standard";

const SWATH_BY_FAMILY: Record<string, string> = {
  "pleiades neo": "Swath: 14 km",
  pleiades: "Swath: 20 km",
  spot: "Swath: 60 km",
};

/** Swath of a product by its name, whatever the resolution: "Pléiades-0.5m" -> "Swath: 20 km" */
export const getSwath = (itemName?: string | null): string =>
  SWATH_BY_FAMILY[getTechspecFamily(itemName)] ?? STANDARD_SWATH;

export const isSwathSpec = (spec: unknown): boolean => /^\s*swath\b/i.test(String(spec ?? ""));

/**
 * The specs after the product was renamed. The swath follows the new name, unless the user
 * chose "Standard" or typed another value.
 */
export const renameSwath = (specs: string[] = [], oldName = "", newName = ""): string[] => {
  const before = getSwath(oldName);
  const after = getSwath(newName);
  if (before === after) return specs;
  if (before === STANDARD_SWATH && !specs.some(isSwathSpec)) return [...specs, after];
  return specs.map((spec) => (spec === before ? after : spec));
};

/** Rows of a group that share their specs with this row, so they are edited together. */
export const rowsWithSameSpecs = (items: any[], groupIndices: number[], idx: number): number[] => {
  const key = (i: number) => JSON.stringify([getSwath(items[i]?.item), items[i]?.techSpecs ?? []]);
  return groupIndices.filter((i) => key(i) === key(idx));
};

/**
 * Builds the technical specification list for a product.
 */
export const buildTechSpecs = (
  itemName: string = "",
  geometricProcessing: string = "",
  spectralBands: string = "",
): string[] => {
  const name = itemName.toLowerCase();

  let processing = "";

  /* ── Processing logic ──────────────────────────────────────── */
  if (name.includes("mono")) {
    processing = "Ortho Rectified";
  }

  if (name.includes("stereo")) {
    processing = "Ortho Ready";
  }

  if (name.includes("tristereo")) {
    processing = "";
  }

  /* ── Check if spectral processing is available ─────────────── */
  const spectralConfig = getSpectralProcessing(itemName);

  const hasSpectral: boolean =
    !!spectralConfig && Array.isArray(spectralConfig.values) && spectralConfig.values.length > 0;

  /* ── Build specs dynamically ───────────────────────────────── */
  const specs: string[] = [
    "Cloud Cover: ≤ 10%",
    `Geo Processing: ${geometricProcessing || "Ortho"}`,
  ];

  // Add spectral bands only if supported
  if (hasSpectral) {
    specs.push(`Spectral Bands: ${spectralBands || "Selected"}`);
  }

  specs.push(getSwath(itemName), "Identical Twin Satellite");

  if (processing) {
    specs.push(processing);
  }

  return specs;
};
