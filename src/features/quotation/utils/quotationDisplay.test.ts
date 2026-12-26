import { expect, it } from "vitest";
import { formatINR, getValidTill } from "./quotationDisplay";

it.each([
  [1311098, "₹13,11,098"],
  ["2925.00", "₹2,925"],
  [1234567.5, "₹12,34,567.50"],
  [0, "₹0"],
  [null, "₹0"],
])("formats %s as %s", (value, expected) => expect(formatINR(value)).toBe(expected));

it.each([
  ["2026-12-26", "30", "2027-01-25"],
  ["2028-02-01", 30, "2028-03-02"],
  ["2026-12-26T00:00:00Z", "15 days", "2027-01-10"],
  ["2026-12-26", "2027-01-31", "2027-01-31"],
  [null, "30", "30"],
  ["2026-12-26", null, "—"],
])("date %s + validity %s -> %s", (date, validity, expected) =>
  expect(getValidTill(date, validity)).toBe(expected),
);
