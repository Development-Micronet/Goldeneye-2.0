/** Indian digit grouping: 1311098 -> "₹13,11,098". Paise are shown only when present. */
export const formatINR = (value: unknown): string => {
  const amount = Math.round((Number(value) || 0) * 100) / 100;
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

/**
 * Last valid day: quotation date + validity days, as YYYY-MM-DD.
 * Returns validity unchanged when it is not a day count or the date is unusable.
 */
export const getValidTill = (date: unknown, validity: unknown): string => {
  const raw = String(validity ?? "").trim();
  const days = raw.match(/^(\d{1,4})(\s*days?)?$/i);
  const ymd = String(date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!days || !ymd) return raw || "—";

  // UTC so the result never shifts by a day with the browser's timezone.
  const till = new Date(Date.UTC(+ymd[1], +ymd[2] - 1, +ymd[3] + Number(days[1])));
  return till.toISOString().slice(0, 10);
};
