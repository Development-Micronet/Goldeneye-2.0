import type {
  OrderCondition,
  OrderField,
  OrderFieldValue,
} from "../features/data/components/sidebar/api/OrderOptions.service";

// Shortened answers of POST /api/products/order-options/

const when = (field: string, ...values: string[]): OrderCondition => ({ field, values });

const option = (
  value: string,
  label: string,
  rules: Pick<OrderFieldValue, "allowed_when" | "default_when"> = {},
): OrderFieldValue => ({ value, label, allowed_when: null, default_when: null, ...rules });

const field = (
  key: string,
  label: string,
  airbus_name: string,
  defaultValue: string,
  values: OrderFieldValue[],
  show_when: OrderCondition | null = null,
): OrderField => ({
  key,
  label,
  airbus_name,
  required: key !== "full_strip",
  default: defaultValue,
  show_when,
  values,
});

const GEOMETRIC = [
  option("ortho", "Ortho"),
  option("projected", "Projected"),
  option("primary", "Primary"),
];
const PROJECTIONS = [
  option("4326", "4326 WGS 1984"),
  option("32644", "32644 WGS84/UTM 44N (N. hemisphere - 78E to 84E)"),
];
const DEMS = [option("best_available", "Best Available"), option("srtm", "SRTM")];
const RADIOMETRIC = field(
  "radiometric_processing",
  "Radiometric Processing",
  "radiometric_processing",
  "reflectance",
  [option("basic", "Basic"), option("reflectance", "Reflectance"), option("display", "Display")],
);
const LICENCE = field("licence", "Licence", "licence", "standard", [
  option("standard", "Standard"),
  option("background_layer", "Background Layer"),
]);
const PRIORITY = field("priority", "Priority", "priority", "standard", [
  option("standard", "Standard"),
  option("rush", "Rush (No Quality Checking)"),
]);

/** Its conditions are a field and values. */
export const PNEO_MONO: OrderField[] = [
  field("full_strip", "Full strip", "fullStrip", "false", [
    option("true", "true"),
    option("false", "false"),
  ]),
  field("geometric_processing", "Geometric Processing", "processing_level", "primary", GEOMETRIC),
  field(
    "projection_code",
    "Projection Code",
    "projection_1",
    "32644",
    PROJECTIONS,
    when("geometric_processing", "ortho", "projected"),
  ),
  field(
    "spectral_bands_combination",
    "Spectral Bands Combination",
    "spectral_processing",
    "full_bundle",
    [
      option("panchromatic", "Panchromatic 30cm"),
      option("full_bundle", "Full Bundle: Panchromatic 30cm + Multispectral 1.2m 6-band"),
    ],
  ),
  field(
    "orthorectification_dem_reference",
    "Orthorectification DEM Reference",
    "dem_1",
    "best_available",
    DEMS,
    when("geometric_processing", "ortho"),
  ),
  field("product_format", "Product Format", "image_format", "dimap_jpeg2000_optimized", [
    option("dimap_jpeg2000_optimized", "DIMAP - Optimised JPEG 2000"),
    option("dimap_geotiff", "DIMAP - GeoTIFF"),
  ]),
  field("pixel_coding", "Pixel Coding", "pixel_coding", "12bits", [
    option("8bits", "8 bits (JPEG 2000 / GeoTIFF)", {
      allowed_when: when("radiometric_processing", "display"),
    }),
    option("12bits", "12 bits (JPEG 2000) / 16 bits (GeoTIFF)", {
      allowed_when: when("radiometric_processing", "basic", "reflectance"),
    }),
  ]),
  RADIOMETRIC,
  LICENCE,
  PRIORITY,
];

/** Pléiades Neo stereo and tristereo have the same conditions as an Airbus text. */
export const WITH_AIRBUS_TEXT: OrderField[] = PNEO_MONO.map((item) => {
  if (item.key === "projection_code") {
    return { ...item, show_when: { condition: "processing_level:^(?!primary).*$" } };
  }
  if (item.key === "orthorectification_dem_reference") {
    return { ...item, show_when: { condition: "processing_level:(ortho)" } };
  }
  return item;
});

/** Two of its defaults depend on another field. */
export const PHR_MONO: OrderField[] = [
  field("geometric_processing", "Geometric Processing", "processing_level", "ortho", GEOMETRIC),
  field(
    "projection_code",
    "Projection Code",
    "projection_1",
    "32644",
    PROJECTIONS,
    when("geometric_processing", "ortho", "projected"),
  ),
  field(
    "spectral_bands_combination",
    "Spectral Bands Combination",
    "spectral_processing",
    "pansharpened",
    [
      option("panchromatic", "Panchromatic 50cm"),
      option("pansharpened", "Pansharpened 50cm 4-band", {
        default_when: when("geometric_processing", "ortho", "projected"),
      }),
      option("bundle", "Bundle: Panchromatic 50cm + Multispectral 2m 4-band", {
        default_when: when("geometric_processing", "primary"),
      }),
    ],
  ),
  field(
    "orthorectification_dem_reference",
    "Orthorectification DEM Reference",
    "dem",
    "best_available",
    DEMS,
    when("geometric_processing", "ortho"),
  ),
  field("pixel_coding", "Pixel Coding", "pixel_coding", "12bits", [
    option("8bits", "8 bits (JPEG 2000 / GeoTIFF)", {
      allowed_when: when("radiometric_processing", "basic", "display"),
      default_when: when("radiometric_processing", "display"),
    }),
    option("12bits", "12 bits (JPEG 2000) / 16 bits (GeoTIFF)", {
      default_when: when("radiometric_processing", "basic", "reflectance"),
    }),
  ]),
  RADIOMETRIC,
  LICENCE,
  PRIORITY,
];
