import { describe, it, expect, vi } from "vitest";
import {
  parseGeospatialFile,
  isGenericLabel,
  validateImportedAoiLayers,
} from "./geospatialUtils";
import JSZip from "jszip";
import { createShapefileZip } from "./shapefileWriter";
import { toast } from "react-toastify";

describe("parseGeospatialFile", () => {
  it("parses GeoJSON string with FeatureCollection", async () => {
    const geojson = JSON.stringify({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Farm Area 1" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [77.1, 28.1],
                [77.2, 28.1],
                [77.2, 28.2],
                [77.1, 28.2],
                [77.1, 28.1],
              ],
            ],
          },
        },
      ],
    });

    const layers = await parseGeospatialFile(geojson, "test-aoi.geojson");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Farm Area 1");
    expect(layers[0].type).toBe("Polygon");
    expect(layers[0].area).toBeGreaterThan(0);
  });

  it("parses KML string with Polygon", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>AOI Polygon KML</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              77.1,28.1,0 77.2,28.1,0 77.2,28.2,0 77.1,28.2,0 77.1,28.1,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const layers = await parseGeospatialFile(kml, "test-aoi.kml");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("AOI Polygon KML");
    expect(layers[0].type).toBe("Polygon");
  });

  it("extracts document name instead of '0' when Placemark name is '0'", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Goa Highway Corridor</name>
    <Placemark>
      <name>0</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              73.8,15.2,0 73.9,15.2,0 73.9,15.3,0 73.8,15.3,0 73.8,15.2,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const layers = await parseGeospatialFile(kml, "highway_route.kml");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Goa Highway Corridor");
    expect(layers[0].type).toBe("Polygon");
  });

  it("extracts file baseName instead of '0' when Placemark has no name or '0' and no document name", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark id="0">
      <name>0</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              73.8,15.2,0 73.9,15.2,0 73.9,15.3,0 73.8,15.3,0 73.8,15.2,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const layers = await parseGeospatialFile(kml, "Goa_Coastal_Route.kml");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Goa_Coastal_Route");
    expect(layers[0].type).toBe("Polygon");
  });

  it("shows toast warning when skipping unsupported geometry type GeometryCollection", async () => {
    const toastWarnSpy = vi.spyOn(toast, "warn");
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Multi Collection Area</name>
    <Placemark>
      <name>Corridor Polygon</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              73.8,15.2,0 73.9,15.2,0 73.9,15.3,0 73.8,15.3,0 73.8,15.2,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
    <Placemark>
      <name>Unsupported MultiGeom</name>
      <MultiGeometry>
        <Point><coordinates>73.85,15.25,0</coordinates></Point>
        <LineString><coordinates>73.8,15.2,0 73.9,15.3,0</coordinates></LineString>
      </MultiGeometry>
    </Placemark>
  </Document>
</kml>`;

    const layers = await parseGeospatialFile(kml, "mixed_geometries.kml");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Corridor Polygon");
    expect(toastWarnSpy).toHaveBeenCalledWith(
      "Skipping unsupported geometry type during import: GeometryCollection",
    );
  });

  it("parses KMZ archive containing doc.kml", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>KMZ Zone Alpha</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              77.1,28.1,0 77.2,28.1,0 77.2,28.2,0 77.1,28.2,0 77.1,28.1,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const zip = new JSZip();
    zip.file("doc.kml", kml);
    const kmzBuffer = await zip.generateAsync({ type: "arraybuffer" });

    const layers = await parseGeospatialFile(
      kmzBuffer,
      "export-aoi-2026-09-18T09_44_26.115Z.kmz",
    );
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("KMZ Zone Alpha");
    expect(layers[0].type).toBe("Polygon");
    expect(layers[0].area).toBeGreaterThan(0);
  });

  it("replaces generic 'Area Features' label with the KMZ file name", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Folder>
      <name>Area Features</name>
      <Placemark>
        <name>Area Features</name>
        <Polygon>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>74.7,19.1,0 74.8,19.1,0 74.8,19.2,0 74.7,19.2,0 74.7,19.1,0</coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>
      </Placemark>
    </Folder>
  </Document>
</kml>`;

    const zip = new JSZip();
    zip.file("doc.kml", kml);
    const kmzBuffer = await zip.generateAsync({ type: "arraybuffer" });

    const layers = await parseGeospatialFile(kmzBuffer, "Ahilyanagar.kmz");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Ahilyanagar");
  });

  it("disambiguates multiple Placemarks with identical names in KMZ archive (e.g. 04090_1, 04090_2)", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>04090</name>
    <Placemark>
      <name>04090</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>77.1,28.1,0 77.2,28.1,0 77.2,28.2,0 77.1,28.2,0 77.1,28.1,0</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
    <Placemark>
      <name>04090</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>77.3,28.3,0 77.4,28.3,0 77.4,28.4,0 77.3,28.4,0 77.3,28.3,0</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const zip = new JSZip();
    zip.file("doc.kml", kml);
    const kmzBuffer = await zip.generateAsync({ type: "arraybuffer" });

    const layers = await parseGeospatialFile(kmzBuffer, "04090.kmz");
    expect(layers).toHaveLength(2);
    expect(layers[0].label).toBe("04090_1");
    expect(layers[1].label).toBe("04090_2");
  });

  it("identifies generic labels correctly with isGenericLabel", () => {
    expect(isGenericLabel("Area Features")).toBe(true);
    expect(isGenericLabel("Area Feature")).toBe(true);
    expect(isGenericLabel("area features")).toBe(true);
    expect(isGenericLabel("Polygon")).toBe(true);
    expect(isGenericLabel("Line Features")).toBe(true);
    expect(isGenericLabel("0")).toBe(true);
    expect(isGenericLabel("0.0")).toBe(true);
    expect(isGenericLabel(null)).toBe(true);
    expect(isGenericLabel(undefined)).toBe(true);

    expect(isGenericLabel("Ahilyanagar")).toBe(false);
    expect(isGenericLabel("Goa Highway Corridor")).toBe(false);
    expect(isGenericLabel("Zone Alpha")).toBe(false);
  });

  it("parses Shapefile ZIP archive (.zip)", async () => {
    const geojson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Shapefile Polygon" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [77.1, 28.1],
                [77.2, 28.1],
                [77.2, 28.2],
                [77.1, 28.2],
                [77.1, 28.1],
              ],
            ],
          },
        },
      ],
    };

    const zipBlob = await createShapefileZip(geojson.features as any);
    const zipBuffer = await zipBlob.arrayBuffer();

    const layers = await parseGeospatialFile(zipBuffer, "export-shapefile.zip");
    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Shapefile Polygon");
    expect(layers[0].type).toBe("Polygon");
  });

  it("parses standalone .shp file", async () => {
    const geojson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Direct SHP" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [77.1, 28.1],
                [77.2, 28.1],
                [77.2, 28.2],
                [77.1, 28.2],
                [77.1, 28.1],
              ],
            ],
          },
        },
      ],
    };

    const zipBlob = await createShapefileZip(geojson.features as any);
    const zipBuffer = await zipBlob.arrayBuffer();
    const zip = await JSZip.loadAsync(zipBuffer);
    const shpFile = Object.values(zip.files).find((f) => f.name.endsWith(".shp"));
    expect(shpFile).toBeDefined();

    const shpBuffer = await shpFile!.async("arraybuffer");
    const layers = await parseGeospatialFile(shpBuffer, "sample_boundary.shp");

    expect(layers).toHaveLength(1);
    expect(layers[0].type).toBe("Polygon");
  });

  it("parses .shp with companion .dbf file", async () => {
    const geojson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Companion AOI" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [77.1, 28.1],
                [77.2, 28.1],
                [77.2, 28.2],
                [77.1, 28.2],
                [77.1, 28.1],
              ],
            ],
          },
        },
      ],
    };

    const zipBlob = await createShapefileZip(geojson.features as any);
    const zipBuffer = await zipBlob.arrayBuffer();
    const zip = await JSZip.loadAsync(zipBuffer);
    const shpBuffer = await Object.values(zip.files)
      .find((f) => f.name.endsWith(".shp"))!
      .async("arraybuffer");
    const dbfBuffer = await Object.values(zip.files)
      .find((f) => f.name.endsWith(".dbf"))!
      .async("arraybuffer");

    const layers = await parseGeospatialFile(shpBuffer, "boundary.shp", {
      shpCompanionFiles: { dbf: dbfBuffer },
    });

    expect(layers).toHaveLength(1);
    expect(layers[0].label).toBe("Companion AOI");
    expect(layers[0].type).toBe("Polygon");
  });

  it("reprojects Shapefile with Web Mercator coordinates to WGS84", async () => {
    // 77.1 deg lon in Web Mercator is ~8582730, 28.1 deg lat is ~3261947
    const geojson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Web Mercator Area" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [8582730, 3261947],
                [8593862, 3261947],
                [8593862, 3274643],
                [8582730, 3274643],
                [8582730, 3261947],
              ],
            ],
          },
        },
      ],
    };

    const zipBlob = await createShapefileZip(geojson.features as any);
    const zipBuffer = await zipBlob.arrayBuffer();
    const zip = await JSZip.loadAsync(zipBuffer);
    const shpBuffer = await Object.values(zip.files)
      .find((f) => f.name.endsWith(".shp"))!
      .async("arraybuffer");

    const layers = await parseGeospatialFile(shpBuffer, "mercator.shp");
    expect(layers).toHaveLength(1);
    expect(layers[0].type).toBe("Polygon");
    // Coordinates must now be in degrees [~77, ~28]
    const coords = layers[0].geojson.geometry.coordinates[0][0];
    expect(coords[0]).toBeCloseTo(77.1, 1);
    expect(coords[1]).toBeCloseTo(28.1, 1);
  });

  it("throws clear error for unsupported file type", async () => {
    await expect(parseGeospatialFile("dummy", "test.pdf")).rejects.toThrow(
      /Unsupported file type: \.pdf/i,
    );
  });

  it("rejects KML containing only MultiGeometry LineString (like PANVEL_AOI.kml) during AOI import validation", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Folder>
      <name>PropertyTax_DroneSurvey_Panvel_20260520</name>
      <Placemark>
        <name>110.7625751725</name>
        <MultiGeometry>
          <LineString>
            <coordinates>73.128365136,18.987216541,0 73.126753571,18.986432289,0 73.128365136,18.987216541,0</coordinates>
          </LineString>
        </MultiGeometry>
      </Placemark>
    </Folder>
  </Document>
</kml>`;

    const parsedLayers = await parseGeospatialFile(kml, "PANVEL_AOI.kml");
    expect(() => validateImportedAoiLayers(parsedLayers)).toThrow(
      /Invalid or corrupted AOI file.*MultiLineString.*Cannot upload this file/i,
    );
  });

  it("rejects mixed GeometryCollection containing Point + LineString with an error", async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Unsupported</name>
      <MultiGeometry>
        <Point><coordinates>73.85,15.25,0</coordinates></Point>
        <LineString><coordinates>73.8,15.2,0 73.9,15.3,0</coordinates></LineString>
      </MultiGeometry>
    </Placemark>
  </Document>
</kml>`;

    await expect(parseGeospatialFile(kml, "mixed_only.kml")).rejects.toThrow(
      /Unsupported geometry type \(GeometryCollection\)/i,
    );
  });

  it("rejects empty or malformed KML files", async () => {
    await expect(parseGeospatialFile("   ", "empty.kml")).rejects.toThrow(/empty/i);
    await expect(
      parseGeospatialFile("<kml><Document><Placemark></kml>", "corrupt.kml"),
    ).rejects.toThrow(/Corrupted KML|Malformed XML|Invalid KML/i);
  });

  it("rejects KML with empty, non-numeric, out-of-range, or degenerate polygon coordinates", async () => {
    const emptyCoordsKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <Polygon><outerBoundaryIs><LinearRing><coordinates></coordinates></LinearRing></outerBoundaryIs></Polygon>
    </Placemark>
  </Document>
</kml>`;
    await expect(parseGeospatialFile(emptyCoordsKml, "empty-coords.kml")).rejects.toThrow(
      /Corrupted \.KML file|No valid features/i,
    );

    const outOfRangeKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <Point><coordinates>999,200,0</coordinates></Point>
    </Placemark>
  </Document>
</kml>`;
    await expect(parseGeospatialFile(outOfRangeKml, "out-of-range.kml")).rejects.toThrow(
      /Corrupted \.KML file|invalid, empty, or out-of-range/i,
    );

    const zeroAreaKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>73.1,18.9,0 73.1,18.9,0 73.1,18.9,0 73.1,18.9,0</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;
    await expect(parseGeospatialFile(zeroAreaKml, "zero-area.kml")).rejects.toThrow(
      /Corrupted \.KML file/i,
    );
  });
});
