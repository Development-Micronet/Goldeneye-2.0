import { describe, expect, it } from "vitest";
import {
  orderMode,
  orderSatellite,
  productionInputs,
  productionValues,
  selectedLabel,
} from "./OrderOptions.service";
import type { OrderField } from "./OrderOptions.service";
import { PHR_MONO, PNEO_MONO, WITH_AIRBUS_TEXT } from "../../../../../test/orderOptions";

const valuesOf = (fields: OrderField[], picked: Record<string, string> = {}) =>
  productionValues(productionInputs(fields, picked));

const optionsOf = (fields: OrderField[], key: string, picked: Record<string, string> = {}) =>
  productionInputs(fields, picked)
    .find((input) => input.key === key)
    ?.options.map((option) => option.value);

describe("which inputs are shown", () => {
  it.each([
    ["ortho", ["projection_code", "orthorectification_dem_reference"]],
    ["projected", ["projection_code"]],
    ["primary", []],
  ])("%s", (geometric_processing, expected) => {
    for (const fields of [PNEO_MONO, WITH_AIRBUS_TEXT, PHR_MONO]) {
      const shown = productionInputs(fields, { geometric_processing }).map((input) => input.key);
      const depending = ["projection_code", "orthorectification_dem_reference"];
      expect(shown.filter((key) => depending.includes(key))).toEqual(expected);
    }
  });

  it("starts with the defaults of the API", () => {
    expect(valuesOf(PNEO_MONO)).toEqual({
      full_strip: false,
      geometric_processing: "primary",
      spectral_bands_combination: "full_bundle",
      product_format: "dimap_jpeg2000_optimized",
      pixel_coding: "12bits",
      radiometric_processing: "reflectance",
      licence: "standard",
      priority: "standard",
    });
    expect(valuesOf(PHR_MONO)).toMatchObject({
      geometric_processing: "ortho",
      projection_code: "32644",
      orthorectification_dem_reference: "best_available",
    });
  });

  it("shows a field when its condition is unknown", () => {
    const fields = PNEO_MONO.map((item) =>
      item.key === "licence"
        ? { ...item, show_when: { condition: "something_new:(" } }
        : item.key === "priority"
          ? { ...item, show_when: { field: "not_in_the_list", values: ["x"] } }
          : item,
    );
    expect(valuesOf(fields)).toMatchObject({ licence: "standard", priority: "standard" });
  });

  it("does not hang when two fields depend on each other", () => {
    const [licence, priority] = PNEO_MONO.slice(-2);
    const fields = [
      { ...licence, show_when: { field: "priority", values: ["standard"] } },
      { ...priority, show_when: { field: "licence", values: ["standard"] } },
    ];
    expect(valuesOf(fields)).toEqual({ licence: "standard", priority: "standard" });
  });
});

describe("which values are allowed and selected", () => {
  it("Pléiades Neo: 8 bits only with Display", () => {
    expect(optionsOf(PNEO_MONO, "pixel_coding")).toEqual(["12bits"]);
    const display = { radiometric_processing: "display" };
    expect(optionsOf(PNEO_MONO, "pixel_coding", display)).toEqual(["8bits"]);
    expect(valuesOf(PNEO_MONO, display).pixel_coding).toBe("8bits");
  });

  it("Pléiades: Display allows both and selects 8 bits", () => {
    const display = { radiometric_processing: "display" };
    expect(optionsOf(PHR_MONO, "pixel_coding", display)).toEqual(["8bits", "12bits"]);
    expect(valuesOf(PHR_MONO, display).pixel_coding).toBe("8bits");
    expect(valuesOf(PHR_MONO, { ...display, pixel_coding: "12bits" }).pixel_coding).toBe("12bits");
  });

  it("changes a default with Primary, but not what the user chose", () => {
    const primary = { geometric_processing: "primary" };
    expect(valuesOf(PHR_MONO).spectral_bands_combination).toBe("pansharpened");
    expect(valuesOf(PHR_MONO, primary).spectral_bands_combination).toBe("bundle");
    const chosen = { ...primary, spectral_bands_combination: "panchromatic" };
    expect(valuesOf(PHR_MONO, chosen).spectral_bands_combination).toBe("panchromatic");
  });

  it("keeps a choice for when it is allowed again", () => {
    const picked = { pixel_coding: "8bits", projection_code: "4326" };
    expect(valuesOf(PNEO_MONO, picked)).toMatchObject({ pixel_coding: "12bits" });
    expect(valuesOf(PNEO_MONO, picked)).not.toHaveProperty("projection_code");
    expect(
      valuesOf(PNEO_MONO, {
        ...picked,
        radiometric_processing: "display",
        geometric_processing: "ortho",
      }),
    ).toMatchObject({ pixel_coding: "8bits", projection_code: "4326" });
  });

  it("an input that is not required can be empty, and is then not sent", () => {
    const fields = PNEO_MONO.map((item) =>
      item.key === "priority" ? { ...item, required: false } : item,
    );
    expect(valuesOf(fields, { priority: "" })).not.toHaveProperty("priority");
  });
});

it("shows Yes or No for Full strip and the text of the API for the rest", () => {
  const labels = Object.fromEntries(
    productionInputs(PNEO_MONO, { full_strip: "true" }).map((item) => [
      item.key,
      selectedLabel(item),
    ]),
  );
  expect(labels).toMatchObject({
    full_strip: "Yes",
    spectral_bands_combination: "Full Bundle: Panchromatic 30cm + Multispectral 1.2m 6-band",
  });
});

it("uses the satellite and mode names of the API", () => {
  expect(["PNEO", "PLEIADESNEO", "PHR", "PLEIADES", "SPOT"].map(orderSatellite)).toEqual([
    "PNEO",
    "PNEO",
    "PHR",
    "PHR",
    "SPOT",
  ]);
  expect(["DMC", "ELEVATION", "sentinel-2", undefined].map(orderSatellite)).toEqual([
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
  expect(
    ["mono", "stereo", "tristereo", "MONO", "STEREO", "TRI", undefined].map(orderMode),
  ).toEqual(["mono", "stereo", "tristereo", "mono", "stereo", "tristereo", "mono"]);
});
