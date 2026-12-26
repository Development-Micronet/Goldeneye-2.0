import { GetTechspec } from "../api/Techspec";

/** Lowercase, strip accents and collapse separators: "Pléiades-Neo" -> "pleiades neo" */
const fold = (value: unknown): string =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s_-]+/g, " ")
    .trim();

/** Product name without its resolution / variant: "Pléiades Neo-0.3m" -> "Pléiades Neo" */
const stripVariant = (name: string): string => {
  const withoutResolution = name.replace(/[\s(-]*\d+(\.\d+)?[\s-]*c?m\b.*$/i, "").trim();
  if (withoutResolution && withoutResolution !== name.trim()) return withoutResolution;
  return name.split("-")[0].trim();
};

/**
 * Key shared by every variant of a product. "Pléiades Neo-0.3m" and
 * "Pleiades-Neo-0.5m" are both "pleiades neo"; "Pleiades-0.5m" is "pleiades".
 */
export const getTechspecFamily = (name?: string | null): string => {
  const folded = fold(name);
  if (!folded) return "";
  if (/\bpneo/.test(folded) || /pleiades ?neo/.test(folded)) return "pleiades neo";
  if (/pleiades|\bphr/.test(folded)) return "pleiades";
  if (/\bspot/.test(folded)) return "spot";
  if (/\bdmc/.test(folded)) return "uk dmc2";
  return fold(stripVariant(String(name)));
};

/** Spellings an image may have been uploaded under, tried in order. */
const FAMILY_SEARCH_NAMES: Record<string, string[]> = {
  "pleiades neo": ["Pléiades Neo", "Pleiades Neo", "Pléiades-Neo", "Pleiades-Neo", "PNEO"],
  pleiades: ["Pléiades", "Pleiades", "PHR"],
  spot: ["SPOT"],
  "uk dmc2": ["UK-DMC2", "DMC"],
};

const toList = (res: any): any[] => {
  const list = [res, res?.results, res?.data].find(Array.isArray) ?? [];
  return list.filter(Boolean);
};

/** Keep the images of a single upload name, so 0.3m and 0.5m uploads are not both shown. */
const pickOneProduct = (images: any[], family: string, itemNames: string[]): any[] => {
  const names = [...new Set(images.map((img) => fold(img.product_name)))];
  const chosen =
    names.find((n) => n === family) ??
    names.find((n) => n && itemNames.some((item) => fold(item).startsWith(n))) ??
    names[0];
  return images
    .filter((img) => fold(img.product_name) === chosen)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
};

const fetchFamilyImages = async (family: string, itemNames: string[]): Promise<any[]> => {
  const searchNames = [
    ...new Set([
      ...(FAMILY_SEARCH_NAMES[family] ?? []),
      ...itemNames.map(stripVariant),
      ...itemNames.map((name) => name.trim()),
    ]),
  ].filter(Boolean);

  for (const searchName of searchNames) {
    try {
      // A search for "Pléiades" can also return "Pléiades Neo", so match the family here.
      const matches = toList(await GetTechspec(searchName)).filter(
        (img) => !img.product_name || getTechspecFamily(img.product_name) === family,
      );
      if (matches.length) return pickOneProduct(matches, family, itemNames);
    } catch (err: any) {
      // The API answers with an error when a product has no image; try the next spelling.
      if (err?.response?.status !== 404) console.warn("Techspec fetch failed:", searchName, err);
    }
  }
  return [];
};

/** Technical specification images for a quotation: one product's images per family. */
export const fetchTechspecImages = async (
  itemNames: (string | null | undefined)[],
): Promise<any[]> => {
  const families = new Map<string, string[]>();
  itemNames.forEach((name) => {
    const family = getTechspecFamily(name);
    if (family) families.set(family, [...(families.get(family) ?? []), String(name)]);
  });

  const results = await Promise.all(
    [...families].map(([family, names]) => fetchFamilyImages(family, names)),
  );
  return results.flat();
};
