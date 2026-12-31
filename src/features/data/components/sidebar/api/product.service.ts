import { apiClient } from "../../../../../api/apiClient";
import { decryptAESGCM } from "../../../../../utils/dataDecrypt";

export type SatelliteProvider = "airbus" | "sentinel" | "planet" | string;

export interface ProductSearchPayload {
  provider: SatelliteProvider;
  start_date?: string;
  end_date?: string;
  cloud_cover: [number, number];
  intersects: {
    type: "Polygon";
    coordinates: number[][][];
  };
  sensors: string[];
  incidence_angle: [number, number];
  start_page: number;
  items_per_page?: number;
  limit?: number;
  sortBy:
  | "date"
  | "cloud_cover"
  | "incident_angle"
  | "+date"
  | "+cloud_cover"
  | "+incident_angle"
  | "-date"
  | "-cloud_cover"
  | "-incident_angle";
  /** Only sent when provider === "airbus" */
  productType?: string;
}

export interface EncryptedResponse {
  data: string;
}

export const searchProducts = async (payload: ProductSearchPayload): Promise<EncryptedResponse> => {
  const response = await apiClient.post<EncryptedResponse>("/products/unf-search/", payload);
  return response.data;
};

export const listofproviderandsensors = async () => {
  const res = await apiClient.get("/products/sensors/");
  return res.data;
};



/* ------------------------------------------------------------------ */
/* Options                                                             */
/* ------------------------------------------------------------------ */

export interface Option {
  value: string;
  label: string;
}

export const APPLICATIONS: Option[] = [
  { value: "satellite imaging", label: "Satellite Imaging" },
  { value: "mapping", label: "Mapping" },
  { value: "agriculture", label: "Agriculture" },
  { value: "defense", label: "Defense" },
  { value: "environment monitoring", label: "Environment Monitoring" },
];

export const DELIVERY_TYPES: Option[] = [{ value: "Network", label: "Network" }];

/* ------------------------------------------------------------------ */
/* Payload                                                             */
/* ------------------------------------------------------------------ */

export interface ArchiveIndentPayload {
  indentType: "Archival";
  full_strip: boolean;
  aoi: { type: "Polygon"; coordinates: number[][][] };
  properties: {
    archive_image_id: string;
    sensor: string;
    acquisitionDate: string;
  };
  deliveryType: string;
  emailId: string;
  comments: string;
  customerReference: string;
  // Shown on the confirmation step; not part of the documented payload.
  application?: string;
  /** The production inputs, by the key they have in the order options. */
  [production: string]: unknown;
}

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */

/** Admin and superadmin order directly. Everyone else raises an indent. */
export const canPlaceOrder = (roleName?: string) => {
  const normalized = roleName?.toLowerCase().trim();
  return normalized === "admin" || normalized === "superadmin";
};

/* ------------------------------------------------------------------ */
/* Requests                                                            */
/* ------------------------------------------------------------------ */

export const INDENT_ENDPOINT = "/indent/";
export const ORDER_ENDPOINT = "/order/";

const unwrap = async (body: any, token: string) => {
  const envelope = typeof body === "string" ? body : body?.data;
  return typeof envelope === "string" ? await decryptAESGCM(envelope, token) : body;
};

/** Raises a request for approval. Available to every role. */
export const submitArchiveIndent = async (payload: ArchiveIndentPayload, token: string) => {
  const res = await apiClient.post(INDENT_ENDPOINT, payload);
  return unwrap(res.data, token);
};

/** Places the order outright. Superadmin only — check the role before calling. */
export const submitArchiveOrder = async (payload: ArchiveIndentPayload, token: string) => {
  const res = await apiClient.post(ORDER_ENDPOINT, payload);
  return unwrap(res.data, token);
};

/**
 * Single entry point for the form: the role decides the endpoint, so a plain
 * user can never reach the order route.
 */
// export const submitArchiveRequest = (
//   payload: ArchiveIndentPayload,
//   token: string,
//   roleName?: string
// ) =>
//   canPlaceOrder(roleName)
//     ? submitArchiveOrder(payload, token)
//     : submitArchiveIndent(payload, token);
  
export const submitArchiveRequest = (
  payload: ArchiveIndentPayload,
  token: string,
  roleName?: string
) => submitArchiveIndent(payload, token);