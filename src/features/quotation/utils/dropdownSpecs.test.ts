import { expect, it } from "vitest";
import { groupItems } from "../assets/preview/Preview";
import { spectralId, spectralLabel } from "../Shared/Product";
import {
  followTypedSpec,
  renameProduct,
  setDropdownSpec,
  syncDropdownSpecs,
} from "./Buildtechnicalspecification";

const bundle = "Bundle: Panchromatic 1.5m + Multispectral 6m 4-band - co-registrated";
const specs = [
  "Cloud Cover: ≤ 10%",
  "Geo Processing: Primary",
  "Spectral Bands: pansharpened_false_color",
  "Swath: 60 km",
];
const saved = {
  item: "SPOT-1.5m",
  geometricprocessing: "Ortho",
  spectralbands: "bundle",
  techSpecs: specs,
};

it("changes only the line of the dropdown", () => {
  expect(setDropdownSpec(specs, "spectralbands", "multispectral")).toEqual([
    specs[0],
    specs[1],
    "Spectral Bands: multispectral",
    specs[3],
  ]);
  expect(setDropdownSpec(["Swath: 60 km"], "geometricprocessing", "Ortho")).toEqual([
    "Swath: 60 km",
    "Geo Processing: Ortho",
  ]);
});

it("corrects old text of saved quotations, also in the PDF", () => {
  const right = [specs[0], "Geo Processing: Ortho", `Spectral Bands: ${bundle}`, specs[3]];
  expect(syncDropdownSpecs(saved).techSpecs).toEqual(right);
  expect((groupItems([saved]) as any)[0].items[0].techSpecs).toEqual(right);
  const selected = { ...saved, techSpecs: ["Spectral Bands: Selected"] };
  expect(syncDropdownSpecs(selected).techSpecs).toEqual([`Spectral Bands: ${bundle}`]);
});

it("keeps lines the user wrote or deleted", () => {
  const own = { ...saved, techSpecs: ["Geo Processing: Ortho, 2 pixel accuracy", "My own line"] };
  expect(syncDropdownSpecs(own).techSpecs).toEqual(own.techSpecs);
  const empty = { ...saved, geometricprocessing: "", spectralbands: "" };
  expect(syncDropdownSpecs(empty).techSpecs).toEqual(specs);
});

it("saves the full name, and opens both full names and old ids", () => {
  expect(spectralLabel("SPOT-1.5m", "bundle")).toBe(bundle);
  expect(spectralLabel("Pleiades-0.5m", "panchromatic")).toBe("Panchromatic 50cm");
  expect(spectralLabel("SPOT-1.5m", bundle)).toBe(bundle);
  expect(spectralLabel("SPOT-1.5m", "")).toBe("");
  expect(spectralId("SPOT-1.5m", bundle)).toBe("bundle");
  expect(spectralId("SPOT-1.5m", "bundle")).toBe("bundle");
  const renamed = { ...saved, item: "Pleiades-0.5m", techSpecs: [`Spectral Bands: ${bundle}`] };
  expect(syncDropdownSpecs(renamed).techSpecs).toEqual([
    "Spectral Bands: Bundle: Panchromatic 50cm + Multispectral 2m 4-band",
  ]);
});

it("follows the new name of a product, and never shows the resolution of another product", () => {
  const row = {
    item: "Pleiades-0.5m",
    spectralbands: "panchromatic",
    techSpecs: ["Spectral Bands: Panchromatic 50cm", "Swath: 20 km"],
  };
  // Archive Search writes the name with an accent
  expect(renameProduct(row, "Pléiades-0.5m")).toEqual({ ...row, item: "Pléiades-0.5m" });

  const other = renameProduct(row, "My product");
  expect(other).toMatchObject({
    spectralbands: "Panchromatic 50cm",
    techSpecs: ["Spectral Bands: Panchromatic 50cm", "Swath: Standard"],
  });
  expect(renameProduct(other, "SPOT-1.5m")).toEqual({
    item: "SPOT-1.5m",
    spectralbands: "panchromatic",
    techSpecs: ["Spectral Bands: Panchromatic 1.5m", "Swath: 60 km"],
  });
});

it("sets the dropdown to what the user typed in its line", () => {
  const typed = (line: string) => followTypedSpec({ ...saved, techSpecs: [line] }, 0);
  const inPdf = (line: string) => (groupItems([typed(line)]) as any)[0].items[0].techSpecs;

  expect(typed("geo processing: primary").geometricprocessing).toBe("Primary");
  expect(typed("Spectral Bands: Panchromatic 1.5m").spectralbands).toBe("panchromatic");
  // Not an option of the dropdown, or in the user's own words
  expect(typed("Geo Processing: Pansharpened").geometricprocessing).toBe("");
  expect(typed("Geo Processing: as agreed").geometricprocessing).toBe("Ortho");
  for (const value of ["Primary", "Pansharpened", "as agreed"]) {
    expect(inPdf(`Geo Processing: ${value}`)).toEqual([`Geo Processing: ${value}`]);
  }
});
