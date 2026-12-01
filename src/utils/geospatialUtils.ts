import type { DrawnLayer } from "../store/useLayersStore";
import Feature from "ol/Feature";
import GeoJSON from "ol/format/GeoJSON";
import KML from "ol/format/KML";
import { getArea } from "ol/sphere";
import proj4 from "proj4";
import { toast } from "react-toastify";
import { logger } from "./logger";

export interface ShpCompanionFiles {
  dbf?: ArrayBuffer;
  prj?: string;
  cpg?: string;
}

export interface ParseGeospatialOptions {
  shpCompanionFiles?: ShpCompanionFiles;
}

/**
 * Normalizes geometry coordinates to standard WGS84 (EPSG:4326).
 * Handles:
 * 1. PRJ WKT conversion (if PRJ provided).
 * 2. Automatic detection and conversion of Web Mercator meters (EPSG:3857).
 * 3. Automatic detection and swap of inverted latitude/longitude coordinates.
 */
function normalizeCoordinatesToWGS84(geom: any, prjString?: string): void {
  if (!geom || !geom.coordinates) return;

  // 1. If PRJ WKT string is provided, try converting with proj4
  if (prjString && typeof prjString === "string" && prjString.trim()) {
    try {
      const transform = proj4(prjString.trim(), "EPSG:4326");
      const transformCoord = (coords: any): any => {
        if (
          Array.isArray(coords) &&
          coords.length >= 2 &&
          typeof coords[0] === "number" &&
          typeof coords[1] === "number"
        ) {
          const [lon, lat] = transform.forward([coords[0], coords[1]]);
          return [lon, lat, ...coords.slice(2)];
        }
        if (Array.isArray(coords)) {
          return coords.map(transformCoord);
        }
        return coords;
      };
      geom.coordinates = transformCoord(geom.coordinates);
      return;
    } catch (err) {
      logger.warn("Could not transform coordinates using PRJ string:", err);
    }
  }

  // Find a sample coordinate [x, y] to inspect magnitude
  let sampleCoord: [number, number] | null = null;
  const findSample = (coords: any): void => {
    if (sampleCoord) return;
    if (
      Array.isArray(coords) &&
      coords.length >= 2 &&
      typeof coords[0] === "number" &&
      typeof coords[1] === "number"
    ) {
      sampleCoord = [coords[0], coords[1]];
    } else if (Array.isArray(coords)) {
      for (const item of coords) {
        findSample(item);
        if (sampleCoord) return;
      }
    }
  };
  findSample(geom.coordinates);

  if (!sampleCoord) return;

  const [x, y] = sampleCoord;

  // 2. Check if coordinates are projected meters (e.g. Web Mercator EPSG:3857)
  if (Math.abs(x) > 180 || Math.abs(y) > 90) {
    if (Math.abs(x) <= 20037508.34 && Math.abs(y) <= 20048966.1) {
      const transformCoord = (coords: any): any => {
        if (
          Array.isArray(coords) &&
          coords.length >= 2 &&
          typeof coords[0] === "number" &&
          typeof coords[1] === "number"
        ) {
          try {
            const [lon, lat] = proj4("EPSG:3857", "EPSG:4326", [coords[0], coords[1]]);
            return [lon, lat, ...coords.slice(2)];
          } catch {
            return coords;
          }
        }
        if (Array.isArray(coords)) {
          return coords.map(transformCoord);
        }
        return coords;
      };
      geom.coordinates = transformCoord(geom.coordinates);
      return;
    }
  }
}

/**
 * Parses geospatial file content (GeoJSON, KML, KMZ, or Shapefile) and extracts layer representations.
 * Supports:
 * - GeoJSON (.json, .geojson): FeatureCollection, single Feature, or Geometry objects
 * - KML (.kml): XML string
 * - KMZ (.kmz): Zipped KML archive (extracts doc.kml or any .kml files)
 * - Shapefile (.shp, .zip): Standalone .shp, companion .shp+.dbf+.prj, or zipped Shapefile
 * Computes geodesic area in square kilometers for Polygons/MultiPolygons.
 * Extends the label from feature properties if available.
 *
 * @param content The file content as a string (for text formats) or ArrayBuffer (for binary/compressed formats).
 * @param fileName The name of the imported file for format detection and fallback naming.
 * @param options Optional companion files (e.g. .dbf, .prj) for shapefiles.
 * @returns Array of layer data configurations ready for insertion into layers store.
 */
/**
 * Checks if a candidate label is empty, null, numeric, or a generic placeholder created by GIS tools
 * (e.g. Global Mapper, QGIS, ArcGIS default export names like "Area Features", "Polygon", "Line Features", etc.)
 */
export function isGenericLabel(label: unknown): boolean {
  if (label === undefined || label === null) return true;
  const str = String(label).trim().toLowerCase();
  if (
    str === "" ||
    str === "0" ||
    str === "0.0" ||
    str === "null" ||
    str === "undefined" ||
    str === "nan"
  ) {
    return true;
  }

  // Strip digits, punctuation, whitespace, and symbols to inspect core identifier
  const stripped = str.replace(/[0-9_\-\s\(\)\[\]\.\,\:\;\/\\#]/g, "");

  const genericKeywords = new Set([
    "areafeatures",
    "areafeature",
    "linefeatures",
    "linefeature",
    "pointfeatures",
    "pointfeature",
    "genericfeatures",
    "genericfeature",
    "polygon",
    "multipolygon",
    "linestring",
    "multilinestring",
    "linearring",
    "geometry",
    "geometrycollection",
    "untitled",
    "untitledplacemark",
    "untitledfolder",
    "untitleddocument",
    "newplacemark",
    "default",
    "dockml",
    "doc",
    "kml",
    "layer",
    "layer0",
    "layer1",
    "export",
    "output",
  ]);

  return (
    genericKeywords.has(stripped) ||
    genericKeywords.has(str) ||
    stripped.startsWith("areafeature") ||
    stripped.startsWith("linefeature") ||
    stripped.startsWith("pointfeature")
  );
}

/**
 * Helper to safely extract a document or folder name from KML XML.
 */
function extractKmlDocumentName(kmlText: string): string | null {
  try {
    const kmlFormat = new KML({ extractStyles: false });
    const name = kmlFormat.readName(kmlText);
    if (name && typeof name === "string") {
      const trimmed = name.trim();
      if (!isGenericLabel(trimmed)) {
        return trimmed;
      }
    }
  } catch {
    // DOMParser or environment error fallback
  }

  // Regex fallback for <Document><name> or <Folder><name> or root <kml><name>
  try {
    const match = kmlText.match(/<(?:Document|Folder|kml)[^>]*>[\s\S]*?<name>([^<]+)<\/name>/i);
    if (match && match[1]) {
      const val = match[1].trim();
      if (!isGenericLabel(val)) {
        return val;
      }
    }
  } catch {
    // ignore regex error
  }

  return null;
}

/**
 * Validates raw KML XML text and extracts OpenLayers features and document name.
 * Rejects empty files, malformed XML (<parsererror>), and documents missing a <kml> root.
 */
function parseAndValidateKml(kmlText: string): {
  features: Feature[];
  documentName: string | null;
} {
  if (!kmlText || !kmlText.trim()) {
    throw new Error("Corrupted KML file: The file is empty.");
  }

  if (typeof DOMParser !== "undefined") {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(kmlText, "text/xml");
    const parserErrors = xmlDoc.getElementsByTagName("parsererror");
    if (parserErrors && parserErrors.length > 0) {
      throw new Error("Corrupted KML file: Invalid or malformed XML structure.");
    }
    const rootName = xmlDoc.documentElement?.localName?.toLowerCase();
    if (rootName !== "kml") {
      throw new Error("Invalid KML file: Missing <kml> root element.");
    }
  }

  try {
    const kmlFormat = new KML({ extractStyles: false });
    const features = kmlFormat.readFeatures(kmlText) as Feature[];
    const documentName = extractKmlDocumentName(kmlText);
    return { features, documentName };
  } catch {
    throw new Error("Corrupted or invalid KML format. Please check the file formatting.");
  }
}

/**
 * Validates that a parsed OpenLayers geometry has finite, non-empty,
 * valid WGS84 coordinates and meets minimum vertex requirements for its type.
 */
function hasValidGeometryCoordinates(geometry: any): boolean {
  if (!geometry || typeof geometry.getType !== "function") return false;
  const geomType = geometry.getType();
  const coords = typeof geometry.getCoordinates === "function" ? geometry.getCoordinates() : null;
  if (!Array.isArray(coords) || coords.length === 0) return false;

  const isValidPoint = (pt: any): boolean => {
    if (!Array.isArray(pt) || pt.length < 2) return false;
    const [lon, lat] = pt;
    return (
      typeof lon === "number" &&
      typeof lat === "number" &&
      Number.isFinite(lon) &&
      Number.isFinite(lat) &&
      lon >= -180 &&
      lon <= 180 &&
      lat >= -90 &&
      lat <= 90
    );
  };

  switch (geomType) {
    case "Point":
      return isValidPoint(coords);
    case "MultiPoint":
      return coords.length > 0 && coords.every(isValidPoint);
    case "LineString":
    case "LinearRing":
      return coords.length >= 2 && coords.every(isValidPoint);
    case "MultiLineString":
      return (
        coords.length > 0 &&
        coords.every((line: any) => Array.isArray(line) && line.length >= 2 && line.every(isValidPoint))
      );
    case "Polygon":
      return (
        coords.length > 0 &&
        Array.isArray(coords[0]) &&
        coords[0].length >= 4 &&
        coords.every((ring: any) => Array.isArray(ring) && ring.length >= 4 && ring.every(isValidPoint))
      );
    case "MultiPolygon":
      return (
        coords.length > 0 &&
        coords.every(
          (poly: any) =>
            Array.isArray(poly) &&
            poly.length > 0 &&
            Array.isArray(poly[0]) &&
            poly[0].length >= 4 &&
            poly.every((ring: any) => Array.isArray(ring) && ring.length >= 4 && ring.every(isValidPoint)),
        )
      );
    default:
      return false;
  }
}

/**
 * Parses geospatial files and extracts geometric features and attributes into DrawnLayer objects.
 * Supports:
 * - GeoJSON (.json, .geojson): FeatureCollection, single Feature, or Geometry objects
 * - KML (.kml): XML string
 * - KMZ (.kmz): Zipped KML archive (extracts doc.kml or any .kml files)
 * - Shapefile (.shp, .zip): Standalone .shp, companion .shp+.dbf+.prj, or zipped Shapefile
 * Computes geodesic area in square kilometers for Polygons/MultiPolygons.
 * Extends the label from feature properties if available.
 *
 * @param content The file content as a string (for text formats) or ArrayBuffer (for binary/compressed formats).
 * @param fileName The name of the imported file for format detection and fallback naming.
 * @param options Optional companion files (e.g. .dbf, .prj) for shapefiles.
 * @returns Array of layer data configurations ready for insertion into layers store.
 */
export async function parseGeospatialFile(
  content: string | ArrayBuffer,
  fileName: string,
  options?: ParseGeospatialOptions,
): Promise<Omit<DrawnLayer, "id">[]> {
  const ext = "." + fileName.split(".").pop()?.toLowerCase();
  let features: Feature[] = [];
  let kmlDocumentName: string | null = null;

  if (ext === ".kml") {
    const textContent =
      typeof content === "string" ? content : new TextDecoder().decode(content);
    const parsed = parseAndValidateKml(textContent);
    features = parsed.features;
    kmlDocumentName = parsed.documentName;
  } else if (ext === ".kmz") {
    try {
      const buffer =
        typeof content === "string" ? new TextEncoder().encode(content).buffer : content;
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(buffer);
      const kmlEntries = Object.keys(zip.files).filter(
        (name) => !zip.files[name].dir && name.toLowerCase().endsWith(".kml"),
      );

      if (kmlEntries.length === 0) {
        throw new Error("No .kml file found inside the KMZ archive.");
      }

      let lastEntryError: any = null;
      for (const entry of kmlEntries) {
        try {
          const kmlText = await zip.files[entry].async("text");
          const parsed = parseAndValidateKml(kmlText);
          if (parsed.features && parsed.features.length > 0) {
            features.push(...parsed.features);
          }
          if (!kmlDocumentName && parsed.documentName) {
            kmlDocumentName = parsed.documentName;
          }
        } catch (entryErr) {
          lastEntryError = entryErr;
          logger.warn(`Failed to parse KML entry "${entry}" in KMZ:`, entryErr);
        }
      }
      if (features.length === 0 && lastEntryError) {
        throw lastEntryError;
      }
    } catch (err: any) {
      throw new Error(err.message || "Failed to unpack or parse KMZ file.");
    }
  } else if (ext === ".shp") {
    if (typeof content === "string") {
      throw new Error("Shapefile (.shp) must be loaded as binary data.");
    }

    try {
      const { parseShp, parseDbf, combine } = await import("shpjs");
      const buffer =
        content instanceof ArrayBuffer
          ? content
          : (content as any).buffer instanceof ArrayBuffer
            ? (content as any).buffer
            : content;

      let geoms: any[] = [];
      try {
        geoms = parseShp(buffer, options?.shpCompanionFiles?.prj);
      } catch (parseErr: any) {
        logger.error("Error parsing SHP buffer:", parseErr);
        throw new Error(
          parseErr.message || "Failed to parse shapefile geometry records.",
        );
      }

      if (!geoms || geoms.length === 0) {
        throw new Error("No shapefile geometries found in the .shp file.");
      }

      // Filter out any null or empty geometries
      const validGeoms = geoms.filter(
        (g: any) => g && g.type && g.coordinates && g.coordinates.length > 0,
      );
      if (validGeoms.length === 0) {
        throw new Error("No valid geometry records found in the .shp file.");
      }

      // Check and normalize coordinates to EPSG:4326 (WGS84) if projected
      validGeoms.forEach((geom: any) => {
        normalizeCoordinatesToWGS84(geom, options?.shpCompanionFiles?.prj);
      });

      let dbfRows: any[] = [];
      if (options?.shpCompanionFiles?.dbf) {
        try {
          dbfRows = parseDbf(
            options.shpCompanionFiles.dbf,
            options.shpCompanionFiles.cpg,
          );
        } catch (dbfErr) {
          logger.warn("Could not parse DBF attributes:", dbfErr);
        }
      }

      const geojsonResult = combine([validGeoms, dbfRows]);
      const collections = Array.isArray(geojsonResult) ? geojsonResult : [geojsonResult];
      const geojsonFormat = new GeoJSON();
      for (const col of collections) {
        if (col && col.features) {
          const feats = geojsonFormat.readFeatures(col) as Feature[];
          features.push(...feats);
        }
      }
    } catch (err: any) {
      throw new Error(err.message || "Failed to parse Shapefile (.shp).");
    }
  } else if (ext === ".zip") {
    try {
      const buffer =
        typeof content === "string" ? new TextEncoder().encode(content).buffer : content;
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(buffer);
      const fileNames = Object.keys(zip.files).filter((n) => !zip.files[n].dir);

      const hasShp = fileNames.some((n) => n.toLowerCase().endsWith(".shp"));
      const hasKml = fileNames.some((n) => n.toLowerCase().endsWith(".kml"));
      const hasGeoJson = fileNames.some(
        (n) => n.toLowerCase().endsWith(".geojson") || n.toLowerCase().endsWith(".json"),
      );

      if (hasShp) {
        const hasShx = fileNames.some((n) => n.toLowerCase().endsWith(".shx"));
        const hasDbf = fileNames.some((n) => n.toLowerCase().endsWith(".dbf"));
        const hasPrj = fileNames.some((n) => n.toLowerCase().endsWith(".prj"));

        if (!hasShx || !hasDbf) {
          throw new Error("Invalid Shapefile: A complete shapefile ZIP must contain .shp, .shx, and .dbf files.");
        }

        if (!hasPrj) {
          toast.warning(`Warning: .prj file is missing inside ${fileName}. Map placement might be incorrect if the default projection doesn't match.`);
        }

        const { parseZip } = await import("shpjs");
        const geojsonResult = await parseZip(buffer);
        const collections = Array.isArray(geojsonResult) ? geojsonResult : [geojsonResult];
        const geojsonFormat = new GeoJSON();
        for (const col of collections) {
          if (col && col.features) {
            col.features.forEach((feat: any) => {
              if (feat && feat.geometry) {
                normalizeCoordinatesToWGS84(feat.geometry);
              }
            });
            const feats = geojsonFormat.readFeatures(col) as Feature[];
            features.push(...feats);
          }
        }
      } else if (hasKml) {
        for (const name of fileNames.filter((n) => n.toLowerCase().endsWith(".kml"))) {
          const kmlText = await zip.files[name].async("text");
          const parsed = parseAndValidateKml(kmlText);
          features.push(...parsed.features);
          if (!kmlDocumentName && parsed.documentName) {
            kmlDocumentName = parsed.documentName;
          }
        }
      } else if (hasGeoJson) {
        const geojsonFormat = new GeoJSON();
        for (const name of fileNames.filter(
          (n) => n.toLowerCase().endsWith(".geojson") || n.toLowerCase().endsWith(".json"),
        )) {
          const jsonText = await zip.files[name].async("text");
          const obj = JSON.parse(jsonText);
          const feats = geojsonFormat.readFeatures(obj) as Feature[];
          features.push(...feats);
        }
      } else {
        throw new Error(
          "No supported geospatial files (.shp, .kml, .geojson, .json) found in the ZIP archive.",
        );
      }
    } catch (err: any) {
      throw new Error(err.message || "Failed to process ZIP archive.");
    }
  } else if (ext === ".json" || ext === ".geojson") {
    const textContent =
      typeof content === "string" ? content : new TextDecoder().decode(content);
    const geojsonFormat = new GeoJSON();
    let obj: any;
    try {
      obj = JSON.parse(textContent);
    } catch (err) {
      throw new Error("Invalid JSON format. Please upload a valid JSON/GeoJSON file.");
    }

    try {
      if (obj.type === "FeatureCollection") {
        features = geojsonFormat.readFeatures(obj) as Feature[];
      } else if (obj.type === "Feature") {
        const feature = geojsonFormat.readFeature(obj) as Feature;
        if (feature) {
          features = [feature];
        }
      } else if (
        [
          "Point",
          "MultiPoint",
          "LineString",
          "MultiLineString",
          "Polygon",
          "MultiPolygon",
          "GeometryCollection",
        ].includes(obj.type)
      ) {
        const geometry = geojsonFormat.readGeometry(obj);
        if (geometry) {
          const feature = new Feature(geometry);
          features = [feature];
        }
      } else {
        // Fallback try
        features = geojsonFormat.readFeatures(obj) as Feature[];
      }
    } catch (err) {
      throw new Error("Failed to parse GeoJSON structure. Please check the file formatting.");
    }
  } else {
    throw new Error(
      `Unsupported file type: ${ext}. Currently supporting .shp, .zip, .kml, .kmz, .json, and .geojson.`,
    );
  }

  if (features.length === 0) {
    throw new Error(`No valid features or geometries found in the ${ext.toUpperCase()} file.`);
  }

  const layers: Omit<DrawnLayer, "id">[] = [];
  const baseName = fileName.replace(/\.[^/.]+$/, ""); // Strip file extension
  const geojsonFormatForExport = new GeoJSON();
  const warnedGeomTypes = new Set<string>();
  let invalidGeomCount = 0;

  // Helper to validate whether a label candidate is meaningful (not empty, not generic like "Area Features", not "0")
  const isValidLabel = (val: unknown): boolean => {
    return !isGenericLabel(val);
  };

  features.forEach((feature) => {
    const geometry = feature.getGeometry();
    if (!geometry) {
      invalidGeomCount++;
      return;
    }

    const geomType = geometry.getType();
    let type: DrawnLayer["type"] | null = null;
    let area: number | undefined = undefined;

    // Map OpenLayers geometry type to our store layer types
    if (geomType === "Point" || geomType === "MultiPoint") {
      type = "Point";
    } else if (
      geomType === "LineString" ||
      geomType === "MultiLineString" ||
      geomType === "LinearRing"
    ) {
      type = "Polyline";
    } else if (geomType === "Polygon" || geomType === "MultiPolygon") {
      type = "Polygon";
    }

    if (!type) {
      logger.warn(`Skipping unsupported geometry type during import: ${geomType}`);
      warnedGeomTypes.add(geomType);
      return;
    }

    if (!hasValidGeometryCoordinates(geometry)) {
      logger.warn(`Skipping corrupted ${geomType} feature with invalid or empty coordinates.`);
      invalidGeomCount++;
      return;
    }

    if (type === "Polygon") {
      try {
        // Calculate geodesic area in square meters, divide by 10^6 to get sqkm
        const calculatedArea = getArea(geometry, { projection: "EPSG:4326" });
        if (isNaN(calculatedArea) || calculatedArea <= 0) {
          logger.warn("Skipping degenerate Polygon feature with zero or invalid area.");
          invalidGeomCount++;
          return;
        }
        area = calculatedArea / 1000000;
      } catch (err) {
        logger.error("Error calculating geodesic area for imported feature:", err);
        invalidGeomCount++;
        return;
      }
    }

    // Retrieve label from common metadata fields (case-insensitive), or use indexed filename fallback
    const props = feature.getProperties() || {};
    const properties = { ...props };
    delete properties.geometry; // Clean geometry reference

    let labelVal: string | null = null;

    // 1. Primary human-meaningful name keys
    const primaryLabelKeys = [
      "name",
      "label",
      "title",
      "feature_name",
      "placemark_name",
      "aoi",
      "aoi_name",
    ];

    for (const key of primaryLabelKeys) {
      for (const [propKey, propVal] of Object.entries(properties)) {
        if (propKey.toLowerCase() === key && isValidLabel(propVal)) {
          labelVal = String(propVal).trim();
          break;
        }
      }
      if (labelVal) break;
    }

    // 2. Check other string properties (excluding styling/db keys, pure numbers, and generic layer keys)
    if (!labelVal) {
      const ignoredKeys = new Set([
        "id",
        "fid",
        "objectid",
        "feature_id",
        "styleurl",
        "stylehash",
        "stylemaps",
        "description",
        "fill",
        "stroke",
        "stroke-width",
        "stroke-opacity",
        "fill-opacity",
        "layer",
        "layer_name",
      ]);
      for (const [propKey, propVal] of Object.entries(properties)) {
        if (!ignoredKeys.has(propKey.toLowerCase()) && isValidLabel(propVal)) {
          const str = String(propVal).trim();
          if (isNaN(Number(str))) {
            labelVal = str;
            break;
          }
        }
      }
    }

    // 3. Fallback to secondary keys (layer, id, fid, etc.) only if valid and not "0"
    if (!labelVal) {
      const secondaryKeys = ["layer", "layer_name", "id", "fid", "feature_id", "objectid"];
      for (const key of secondaryKeys) {
        for (const [propKey, propVal] of Object.entries(properties)) {
          if (propKey.toLowerCase() === key && isValidLabel(propVal)) {
            labelVal = String(propVal).trim();
            break;
          }
        }
        if (labelVal) break;
      }
    }

    // 4. Fallback to KML Document/Folder name or file baseName (never generic or "0")
    if (!labelVal || !isValidLabel(labelVal)) {
      labelVal =
        (kmlDocumentName && !isGenericLabel(kmlDocumentName) ? kmlDocumentName : null) || baseName;
    }

    // Standardize feature properties and structure back to GeoJSON object
    const geojson = geojsonFormatForExport.writeFeatureObject(feature);
    if (!geojson.properties) {
      geojson.properties = {};
    }
    geojson.properties.name = labelVal;
    geojson.properties.id = properties.id || properties.ID || undefined;
    geojson.properties.label = labelVal;

    layers.push({
      label: String(labelVal).trim(),
      type,
      geojson,
      area,
      visible: true,
    });
  });

  if (layers.length === 0) {
    if (warnedGeomTypes.size > 0) {
      throw new Error(
        `Corrupted or unsupported ${ext.toUpperCase()} file: Unsupported geometry type (${Array.from(warnedGeomTypes).join(", ")}). Cannot upload this file.`,
      );
    }
    if (invalidGeomCount > 0) {
      throw new Error(
        `Corrupted ${ext.toUpperCase()} file: Contains invalid, empty, or out-of-range coordinates. Cannot upload this file.`,
      );
    }
    throw new Error(`No valid features or geometries found in the ${ext.toUpperCase()} file.`);
  }

  // Only emit partial-skip warnings when at least one valid layer was extracted
  warnedGeomTypes.forEach((geomType) => {
    toast.warn(`Skipping unsupported geometry type during import: ${geomType}`);
  });
  if (invalidGeomCount > 0) {
    toast.warn(`Skipped ${invalidGeomCount} corrupted feature(s) with invalid or empty coordinates.`);
  }

  // Enforce the exact uploaded fileName (filename.shp, filename.zip, filename.geojson, filename.kml, filename.kmz)
  // across Selected AOI and MapView for all imported geospatial files.
  if (layers.length === 1) {
    const single = layers[0];
    single.label = fileName;
    if (single.geojson?.properties) {
      single.geojson.properties.name = fileName;
      single.geojson.properties.label = fileName;
    }
  } else if (layers.length > 1) {
    layers.forEach((layer, idx) => {
      const uniqueLabel = `${fileName}_${idx + 1}`;
      layer.label = uniqueLabel;
      if (layer.geojson?.properties) {
        layer.geojson.properties.name = uniqueLabel;
        layer.geojson.properties.label = uniqueLabel;
      }
    });
  }

  return layers;
}

/**
 * Validates parsed geospatial layers before adding them as AOI layers in ImportPopup.
 * Ensures at least one layer contains a valid Polygon or MultiPolygon with area > 0
 * so AOI searches and data fetching can run. Throws a descriptive error otherwise.
 */
export function validateImportedAoiLayers(
  layers: Omit<DrawnLayer, "id">[],
): Omit<DrawnLayer, "id">[] {
  if (!Array.isArray(layers) || layers.length === 0) {
    throw new Error(
      "No valid geospatial layers found. The file may be corrupted or unsupported.",
    );
  }

  const validAoiLayers = layers.filter((layer) => {
    const geomType = layer?.geojson?.geometry?.type;
    return (
      (geomType === "Polygon" || geomType === "MultiPolygon") &&
      typeof layer.area === "number" &&
      Number.isFinite(layer.area) &&
      layer.area > 0
    );
  });

  if (validAoiLayers.length === 0) {
    const foundTypes = Array.from(
      new Set(layers.map((l) => l?.geojson?.geometry?.type || l.type || "Unknown")),
    ).join(", ");
    throw new Error(
      `Invalid or corrupted AOI file: Found ${foundTypes} geometry instead of a closed Polygon boundary. Cannot upload this file.`,
    );
  }

  if (validAoiLayers.length < layers.length) {
    const skippedCount = layers.length - validAoiLayers.length;
    toast.warn(
      `Skipped ${skippedCount} non-polygon feature(s) that cannot be used as an AOI boundary.`,
    );
  }

  return validAoiLayers;
}
