import { describe, expect, it } from "vitest";
import { buildPreviewHTML } from "../assets/preview/Preview";
import { groupLimit, groupRows } from "./productGroups";

const stereo = {
  item: "Pléiades-0.5m",
  acquisition_mode: "stereo",
  cgst_pct: 9,
  sgst_pct: 9,
  igst_pct: 0,
};
const settings = (row: any) => [row.cloud_cover, row.angle, row.date, row.task_type].join("|");
const image1 = { ...stereo, cloud_cover: 0, angle: 15.92, date: "2012-10-03" };
const image2 = { ...stereo, cloud_cover: 0.000558, angle: 10.88, date: "2013-02-23" };

describe("groupRows", () => {
  it("puts two images of the same product in one group", () => {
    expect(groupRows([image1, image2], settings)).toEqual([[0, 1]]);
  });

  it("keeps mono, tasking and other products apart", () => {
    const rows = [
      image1,
      { ...image2, acquisition_mode: "mono" },
      { ...image2, task_type: "tasking" },
      { ...image2, item: "SPOT-1.5m", date: "2014-01-01" },
      { ...image2, date: "2015-01-01" },
    ];
    expect(groupRows(rows, settings)).toEqual([[0, 4], [1], [2], [3]]);
  });

  it("does not mix GST rates, and uses the page rate for rows without their own", () => {
    const page = { cgst_pct: 9, sgst_pct: 9, igst_pct: 0 };
    const own = { ...image2, cgst_pct: undefined, sgst_pct: undefined, igst_pct: undefined };
    expect(groupRows([image1, own], settings, page)).toEqual([[0, 1]]);
    expect(groupRows([image1, { ...image2, cgst_pct: 0, sgst_pct: 0 }], settings)).toEqual([
      [0],
      [1],
    ]);
  });

  it("keeps a new row without a name with the rows of its group", () => {
    const blank = { ...image2, item: "" };
    expect(groupRows([image1, image2, blank], settings)).toEqual([[0, 1, 2]]);
    expect(groupRows([{ ...image1, item: "" }, blank], settings)).toEqual([[0], [1]]);
  });
});

it("shows the highest cloud cover and angle, also for 0", () => {
  expect(groupLimit([image1], "cloud_cover")).toBe("≤ 0%");
  expect(groupLimit([image1, image2], "cloud_cover")).toBe("≤ 0.000558%");
  expect(groupLimit([image2, image1], "angle")).toBe("≤ 15.92°");
  expect(groupLimit([{ angle: "0-30" }], "angle")).toBe("≤ 30°");
  expect(groupLimit([{ angle: "" }], "angle")).toBe("");
});

const pdf = (...specsOfRows: string[][]): string =>
  (buildPreviewHTML as any)({
    from_company: "Micronet Solutions",
    items: specsOfRows.map((techSpecs, i) => ({
      ...[image1, image2][i],
      area: 25,
      price: 10,
      amount: 250,
      techSpecs,
    })),
    terms_and_specifications: [],
  });
const specs = ["Cloud Cover: ≤ 10%", "Swath: 20 km"];

it("makes one part with one total in the PDF", () => {
  const html = pdf(specs, specs);
  expect(html).toContain("PART A");
  expect(html).not.toContain("PART B");
  expect(html).toContain("₹ 590.00");
  expect(html.split("Swath: 20 km")).toHaveLength(2);
  // A row made with "Add Item" has fewer specifications
  expect(pdf(specs, [specs[0]])).not.toContain("PART B");
});

it("makes two parts for Ortho and Primary, with the signature after the last one", () => {
  const html = pdf([...specs, "Geo Processing: Ortho"], [...specs, "Geo Processing: Primary"]);
  const [partA, partB] = html.split("PART B");
  expect(partA).toContain("Geo Processing: Ortho");
  expect(partA).not.toContain("Primary");
  expect(partB).toContain("Geo Processing: Primary");
  expect(partB).not.toContain("Ortho");
  const signature = "Signature will be provided after order confirmation.";
  expect(partA).not.toContain(signature);
  expect(partB).toContain(signature);
});
