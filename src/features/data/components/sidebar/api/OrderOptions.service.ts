import { apiClient } from "../../../../../api/apiClient";
import { apiErrorMessage, unwrap } from "./Tasking.service";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/** "When this field has one of these values", or the same as an Airbus text. */
export type OrderCondition = { field: string; values: string[] } | { condition: string };

export interface OrderFieldValue {
  /** What the API receives. */
  value: string;
  /** What the dropdown shows. */
  label: string;
  allowed_when?: OrderCondition | null;
  default_when?: OrderCondition | null;
}

export interface OrderField {
  key: string;
  label: string;
  airbus_name: string;
  required: boolean;
  default: string | null;
  show_when: OrderCondition | null;
  values: OrderFieldValue[];
}

/** A field that is shown now, with its allowed values and the selected one. */
export interface ProductionInput {
  key: string;
  label: string;
  required: boolean;
  options: OrderFieldValue[];
  value: string;
}

/** What is sent for the production inputs. */
export type ProductionValues = Record<string, string | boolean>;

export interface OrderOptionsRequest {
  satellite: string;
  mode: string;
  aoi: { type: "Polygon"; coordinates: number[][][] };
}

/* ------------------------------------------------------------------ */
/* Request                                                             */
/* ------------------------------------------------------------------ */

const SATELLITES: Record<string, string> = {
  PNEO: "PNEO",
  PLEIADESNEO: "PNEO",
  PHR: "PHR",
  PLEIADES: "PHR",
  SPOT: "SPOT",
};

/** The API's name of a satellite. It has no options for others, such as Sentinel or DMC. */
export const orderSatellite = (name: unknown): string | undefined =>
  SATELLITES[String(name).toUpperCase()];

/** The API's name of a product type ("stereo") or a tasking mode ("TRI"). */
export const orderMode = (name: unknown) => {
  const text = String(name).toLowerCase();
  if (text.includes("tri")) return "tristereo";
  return text.includes("stereo") ? "stereo" : "mono";
};

/** The production fields of a satellite, live from Airbus. Only a look-up: it orders nothing. */
export const fetchOrderOptions = async (
  request: OrderOptionsRequest,
  token: string,
): Promise<OrderField[]> => {
  try {
    const res = await apiClient.post("/products/order-options/", request);
    const fields = (await unwrap(res.data, token))?.data?.fields;
    if (Array.isArray(fields)) return fields;
    throw new Error("The answer has no fields.");
  } catch (error) {
    const message = await apiErrorMessage(error, token);
    throw new Error(message ?? "Could not load the production options.", { cause: error });
  }
};

/* ------------------------------------------------------------------ */
/* Conditions                                                          */
/* ------------------------------------------------------------------ */

const readCondition = (condition: OrderCondition) => {
  if ("field" in condition) {
    return { name: condition.field, matches: (value: string) => condition.values.includes(value) };
  }

  // Airbus text: the field, then a pattern, such as "processing_level:^(?!primary).*$"
  const [name, ...rest] = condition.condition.split(":");
  const pattern = new RegExp(rest.join(":"));
  return { name, matches: (value: string) => pattern.test(value) };
};

/**
 * The inputs to show now. `picked` has only what the user chose: a choice that is not allowed
 * at the moment is skipped, and it is back when it is allowed again.
 */
export const productionInputs = (
  fields: OrderField[],
  picked: Record<string, string>,
): ProductionInput[] => {
  const values = new Map<string, string | undefined>();

  /** `unreadable` is the answer for a condition this code does not understand. */
  const isMet = (condition: OrderCondition, unreadable: boolean) => {
    try {
      const { name, matches } = readCondition(condition);
      const field = fields.find((item) => item.key === name || item.airbus_name === name);
      if (!field) return unreadable;
      const value = valueOf(field);
      return value !== undefined && matches(value);
    } catch {
      return unreadable;
    }
  };

  const allowedValues = (field: OrderField) =>
    field.values.filter((option) => !option.allowed_when || isMet(option.allowed_when, true));

  const select = (field: OrderField) => {
    if (field.show_when && !isMet(field.show_when, true)) return undefined;
    if (!field.required && picked[field.key] === "") return "";

    const options = allowedValues(field);
    const option =
      options.find(({ value }) => value === picked[field.key]) ??
      options.find(({ default_when }) => default_when && isMet(default_when, false)) ??
      options.find(({ value }) => value === field.default) ??
      options[0];
    return option?.value;
  };

  /** The selected value, or undefined when the field is not shown. */
  const valueOf = (field: OrderField) => {
    if (!values.has(field.key)) {
      // For two fields that depend on each other
      values.set(field.key, field.default ?? undefined);
      values.set(field.key, select(field));
    }
    return values.get(field.key);
  };

  return fields.flatMap((field) => {
    const value = valueOf(field);
    if (value === undefined) return [];
    const { key, label, required } = field;
    return [{ key, label, required, options: allowedValues(field), value }];
  });
};

/* ------------------------------------------------------------------ */
/* Showing and sending                                                 */
/* ------------------------------------------------------------------ */

/** A field with only true and false, such as Full strip. */
export const isCheckbox = (input: ProductionInput) =>
  input.options.every(({ value }) => value === "true" || value === "false");

export const selectedLabel = (input: ProductionInput) => {
  if (isCheckbox(input)) return input.value === "true" ? "Yes" : "No";
  return input.options.find(({ value }) => value === input.value)?.label ?? "";
};

/** What is sent. A field that is not shown is not in it. */
export const productionValues = (inputs: ProductionInput[]): ProductionValues =>
  Object.fromEntries(
    inputs
      .filter(({ value }) => value !== "")
      .map((input) => [input.key, isCheckbox(input) ? input.value === "true" : input.value]),
  );
