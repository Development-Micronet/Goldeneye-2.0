export interface AoiPolygon {
  type: "Polygon";
  coordinates: number[][][];
}

/** The polygon of an area on the map. Of an area with several parts, the first one. */
export const aoiPolygonOf = (layer: any): AoiPolygon | null => {
  const geom = layer?.geojson?.geometry;
  if (geom?.type === "Polygon") return geom;
  if (geom?.type === "MultiPolygon" && geom.coordinates?.length > 0) {
    return { type: "Polygon", coordinates: geom.coordinates[0] };
  }
  return null;
};
