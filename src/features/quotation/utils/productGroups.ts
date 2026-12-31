type Row = Record<string, any>;

/** "ARCHIVAL · MONO". A mode in the name wins, because the user can type it there. */
export function productTypeLabel(item: Row): string {
  const task = /tasking/i.test(item.task_type ?? "") ? "TASKING" : "ARCHIVAL";
  const mode = [item.item, item.acquisition_mode]
    .map((text) => String(text ?? "").match(/tri[-_\s]?stereo|stereo|\bmono\b/i)?.[0])
    .find(Boolean);
  if (!mode) return task;
  return `${task} · ${mode.toUpperCase().replace(/[^A-Z]/g, "")}`;
}

/** One group or part has one tax calculation, so rows with another GST or VAT are never together. */
const taxKey = (item: Row, defaultRates: Row): string =>
  ["cgst_pct", "sgst_pct", "igst_pct", "vat_pct"]
    .map((field) => parseFloat(item[field] ?? defaultRates[field]) || 0)
    .join("|");

/** The same for "Pléiades-0.5m ARCHIVAL · STEREO" in every row, null for a row without a name. */
const productKey = (item: Row): string | null => {
  const name = String(item.item ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return name ? `${name}|${productTypeLabel(item)}` : null;
};

/**
 * Row numbers per group. Rows with the same tax are together when they are the same product, or
 * when they have the same settings (such as a row made with "Add Item").
 */
export const groupRows = (
  items: Row[],
  settingsKey: (item: any) => string,
  defaultRates: Row = {},
): number[][] => {
  const taxes = items.map((item) => taxKey(item, defaultRates));
  const settings = items.map(settingsKey);
  const products = items.map(productKey);
  const groupOf = items.map((_, i) => i);

  items.forEach((_, i) => {
    for (let j = 0; j < i; j++) {
      const together =
        taxes[i] === taxes[j] &&
        (settings[i] === settings[j] || (products[i] !== null && products[i] === products[j]));
      if (!together || groupOf[i] === groupOf[j]) continue;
      const [first, second] = [groupOf[i], groupOf[j]].sort((a, b) => a - b);
      groupOf.forEach((group, k) => {
        if (group === second) groupOf[k] = first;
      });
    }
  });

  return [...new Set(groupOf)].map((group) =>
    items.map((_, i) => i).filter((i) => groupOf[i] === group),
  );
};

/** "Geo Processing: Ortho" -> "geo processing" has "ortho". A line without a name is left out. */
const specValues = (specs: unknown[]): Map<string, string> => {
  const values = new Map<string, string>();
  specs.forEach((spec) => {
    const [, name, value] = String(spec ?? "").match(/^\s*([^:]+?)\s*:\s*(.*?)\s*$/) ?? [];
    if (!name || !value) return;
    const key = name.toLowerCase();
    values.set(key, [values.get(key), value.toLowerCase()].filter(Boolean).join("|"));
  });
  return values;
};

/** The same specification with another value, such as "Geo Processing" Ortho and Primary. */
const contradicts = (a: unknown[], b: unknown[]): boolean => {
  const values = specValues(a);
  return [...specValues(b)].some(([name, value]) => (values.get(name) ?? value) !== value);
};

/**
 * Divides a group for the PDF, where a part has one list of specifications for all its rows: rows
 * that contradict each other get their own part. A row that only has fewer lines stays.
 */
export const splitBySpecs = (group: number[], specsOf: (index: number) => unknown[]): number[][] => {
  const parts: number[][] = [];
  group.forEach((i) => {
    const part = parts.find((rows) => !rows.some((j) => contradicts(specsOf(j), specsOf(i))));
    if (part) part.push(i);
    else parts.push([i]);
  });
  return parts;
};

const upperLimit = (value: any): number => {
  if (value === undefined || value === null || value === "") return NaN;
  const parts = Array.isArray(value) ? value : String(value).split("-");
  return parseFloat(parts[parts.length - 1]);
};

/** "≤ 15.92°": the highest value of the rows, so it is true for all of them. "" when unknown. */
export const groupLimit = (rows: Row[], field: "cloud_cover" | "angle"): string => {
  const limits = rows.map((row) => upperLimit(row?.[field])).filter((limit) => !isNaN(limit));
  if (!limits.length) return "";
  const max = Math.max(...limits);
  return field === "angle" ? `≤ ${Number(max.toFixed(2))}°` : `≤ ${max}%`;
};
