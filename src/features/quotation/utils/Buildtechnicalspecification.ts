import {
  GeometricProcessing,
  getSpectralProcessing,
  productData,
  spectralId,
  spectralLabel,
} from "../Shared/Product";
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
const renameSwath = (specs: string[] = [], oldName = "", newName = ""): string[] => {
  const before = getSwath(oldName);
  const after = getSwath(newName);
  if (before === after) return specs;
  if (before === STANDARD_SWATH && !specs.some(isSwathSpec)) return [...specs, after];
  return specs.map((spec) => (spec === before ? after : spec));
};

/** The dropdowns that also have a line in the technical specifications. */
const DROPDOWN_LINES = {
  geometricprocessing: "Geo Processing",
  spectralbands: "Spectral Bands",
} as const;
type DropdownField = keyof typeof DROPDOWN_LINES;

export const isDropdownField = (field: string): field is DropdownField => field in DROPDOWN_LINES;

const lineOf = (field: DropdownField) =>
  new RegExp(`^\\s*${DROPDOWN_LINES[field]}\\s*:\\s*(.*?)\\s*$`, "i");

/** What the specifications show for a dropdown value: spectral options have a full name. */
export const dropdownText = (itemName: string, field: DropdownField, value?: string): string =>
  field === "spectralbands"
    ? spectralLabel(itemName, spectralId(itemName, value))
    : (value ?? "");

/** The specs after the user chose another value in a dropdown: only the line of it changes. */
export const setDropdownSpec = (
  specs: string[] = [],
  field: DropdownField,
  value: string,
): string[] => {
  const line = `${DROPDOWN_LINES[field]}: ${value}`;
  const indexOf = (f: DropdownField) =>
    specs.findIndex((spec) => lineOf(f).test(String(spec ?? "")));
  const index = indexOf(field);
  if (index !== -1) return specs.map((spec, i) => (i === index ? line : spec));

  // A new "Spectral Bands" line goes below "Geo Processing", as in the standard list
  const geo = field === "spectralbands" ? indexOf("geometricprocessing") : -1;
  const at = geo === -1 ? specs.length : geo + 1;
  return [...specs.slice(0, at), line, ...specs.slice(at)];
};

// "Selected" is written while nothing is chosen, "Pansharpened" was a Geo Processing option before
const DROPDOWN_VALUES = new Set(
  [
    "Selected",
    "Pansharpened",
    ...GeometricProcessing.map((option) => option.Value),
    ...productData.flatMap((product) =>
      product.spectral_processing.values.flatMap(({ id, label }) => [id, label]),
    ),
  ].map((value) => value.toLowerCase()),
);

/**
 * Corrects quotations that were saved with an old value in the text. A line that the user wrote
 * in their own words, or deleted, stays as it is.
 */
export const syncDropdownSpecs = <T extends Record<string, any>>(item: T): T => {
  if (!Array.isArray(item.techSpecs)) return item;
  let techSpecs: string[] = item.techSpecs;
  (Object.keys(DROPDOWN_LINES) as DropdownField[]).forEach((field) => {
    const old = techSpecs.map((spec) => String(spec ?? "").match(lineOf(field))?.[1]).find(Boolean);
    const value = dropdownText(item.item, field, item[field]);
    if (value && old && old !== value && DROPDOWN_VALUES.has(old.toLowerCase())) {
      techSpecs = setDropdownSpec(techSpecs, field, value);
    }
  });
  return { ...item, techSpecs };
};

/** The row after the product was renamed: its swath and spectral option follow the new name. */
export const renameProduct = <T extends Record<string, any>>(item: T, name: string): T =>
  syncDropdownSpecs({
    ...item,
    item: name,
    spectralbands: spectralId(name, spectralLabel(item.item, item.spectralbands)),
    techSpecs: renameSwath(item.techSpecs, item.item, name),
  });

const optionOf = (itemName: string, field: DropdownField, text: string): string => {
  const isText = (value: string) => value.toLowerCase() === text.toLowerCase();
  return field === "geometricprocessing"
    ? (GeometricProcessing.find(({ Value }) => isText(Value))?.Value ?? "")
    : (getSpectralProcessing(itemName)?.values.find(({ id, label }) => isText(id) || isText(label))
        ?.id ?? "");
};

/**
 * The row after the user typed a line of a dropdown, such as "Geo Processing: Primary". The
 * dropdown follows the text, or becomes empty when it does not have that option. Otherwise the PDF
 * would show the dropdown and not what was typed.
 */
export const followTypedSpec = <T extends Record<string, any>>(item: T, specIndex: number): T => {
  const line = String(item.techSpecs?.[specIndex] ?? "");
  const field = (Object.keys(DROPDOWN_LINES) as DropdownField[]).find((f) => lineOf(f).test(line));
  const text = field && line.match(lineOf(field))?.[1];
  if (!text || !DROPDOWN_VALUES.has(text.toLowerCase())) return item;
  return syncDropdownSpecs({ ...item, [field]: optionOf(item.item, field, text) });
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
    specs.push(`Spectral Bands: ${spectralLabel(itemName, spectralBands) || "Selected"}`);
  }

  specs.push(getSwath(itemName), "Identical Twin Satellite");

  if (processing) {
    specs.push(processing);
  }

  return specs;
};
