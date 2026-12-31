/**
 * The server has one field for the address, "street", and none for Address Line 2. So both lines
 * go in it, below each other: "Plot 12,\nMG Road". The PDF shows that as "Plot 12, MG Road".
 */
export const joinStreet = (line1: string, line2: string): string =>
  [line1, line2].filter((line) => line?.trim()).join(",\n");

/** The two address lines of a saved quotation. (A form sends a line break as "\r\n".) */
export const splitStreet = (street?: string | null): [string, string] => {
  const [line1, ...rest] = (street ?? "").split(/,?\r?\n/);
  return [line1, rest.join(", ")];
};
