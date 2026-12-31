import { describe, expect, it } from "vitest";
import type { SelectedArchiveProduct } from "../features/data/components/sidebar/store/useArchiveProductStore";
import { buildExportPayload, createHTMLFile } from "./Exportfunction";

describe("buildExportPayload", () => {
  it("maps selected products and AOI into the backend export payload", () => {
    const products = [
      {
        id: "product-1",
        name: "Product 1",
        imageUrl: "https://example.com/quicklook.jpg",
        coordinates: null,
        geometry: { type: "Polygon", coordinates: [[[0, 0]]] },
        date: "2024-01-01",
        sensor: "PNEO",
        raw: {
          acquisitionDate: "2024-01-01",
          acquisitionIdentifier: "abc-123",
          resolution: 0.3,
          platform: "PLEIADES",
          incidenceAngle: 9.5,
          cloudCover: 2,
          processingLevel: "ALBUM",
          productType: "mono",
        },
      },
    ] as SelectedArchiveProduct[];

    const payload = buildExportPayload({
      format: "kmz",
      items: products,
      aoi: {
        type: "Polygon",
        coordinates: [[[77.7, 20.6]]],
      },
      filename: "sample.kmz",
      lang: "en",
      extraInfos: { exportedBy: "Test" },
    });

    expect(payload.format).toBe("kmz");
    expect(payload.filename).toBe("sample.kmz");
    expect(payload.aois).toEqual([
      {
        label: "Polygon 1",
        value: "aoi_polygon_1",
        coordinates: [[[77.7, 20.6]]],
      },
    ]);
    expect(payload.items[0]).toMatchObject({
      type: "Feature",
      id: "product-1",
      geometry: { type: "Polygon", coordinates: [[[0, 0]]] },
      properties: expect.objectContaining({
        id: "product-1",
        name: "Product 1",
        acquisitionDate: "2024-01-01",
      }),
    });
  });
});

describe("createHTMLFile", () => {
  const read = (file: File) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(file);
    });
  /** "Sun Azimuth" -> "123.46°" */
  const valuesOf = async (product: object) => {
    const text = await read(createHTMLFile({ items: [product as SelectedArchiveProduct] }));
    const page = new DOMParser().parseFromString(text, "text/html");
    expect(page.querySelector("meta")?.getAttribute("charset")).toBe("utf-8");
    return Object.fromEntries(
      [...page.querySelectorAll(".info p")].map((line) =>
        line.textContent!.replace(/\s+/g, " ").trim().split(/: (.*)/),
      ),
    );
  };

  it("has the values of every provider", async () => {
    const airbus = {
      name: "Pléiades",
      raw: { platform: "PHR1A", resolution: 0.5, cloudCover: 0, illuminationAzimuthAngle: 123.456 },
    };
    expect(await valuesOf(airbus)).toMatchObject({
      Resolution: "0.5m (PHR1A)",
      "Cloud Cover": "0%",
      "Sun Azimuth": "123.46°",
      "Sun Elevation": "-",
    });

    const planet = {
      name: "SkySat",
      acquisitionDate: "2026-01-02",
      resolution: 0.5,
      cloud_cover: 7,
      incidenceAngle: 12.345,
      raw: { sun_azimuth: 88.1, sun_elevation: 40 },
    };
    expect(await valuesOf(planet)).toMatchObject({
      "Acquisition Date": "2026-01-02",
      Resolution: "0.5m (SkySat)",
      "Incidence Angle": "12.35°",
      "Cloud Cover": "7%",
      "Sun Azimuth": "88.10°",
      "Sun Elevation": "40.00°",
    });

    const sentinel = { name: "Sentinel-2", raw: { "view:sun_azimuth": 150.2 } };
    expect(await valuesOf(sentinel)).toMatchObject({ "Sun Azimuth": "150.20°", "Cloud Cover": "-" });
  });
});
