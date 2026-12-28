const MAHARASHTRA = "Maharashtra";

export interface GstRates {
  cgst_pct: number;
  sgst_pct: number;
  igst_pct: number;
}

/** Maharashtra (or no state yet) is CGST + SGST. Other states and other countries are IGST. */
export const gstRatesFor = (country: string, state: string): GstRates => {
  const isInterState =
    (country !== "" && country !== "India") || (state !== "" && state !== MAHARASHTRA);
  return isInterState
    ? { cgst_pct: 0, sgst_pct: 0, igst_pct: 18 }
    : { cgst_pct: 9, sgst_pct: 9, igst_pct: 0 };
};

const num = (value: any) => parseFloat(value) || 0;

/**
 * Moves one product row to the GST of the new place and calculates its amounts again.
 * A rate typed by the user stays when it still fits: 0% everywhere, or IGST 5% from one
 * state to another. A row of the wrong tax type gets the new rates.
 */
export const moveRowToGst = (row: any, from: GstRates, to: GstRates, discountPct = 0): any => {
  const now = {
    cgst_pct: num(row.cgst_pct ?? from.cgst_pct),
    sgst_pct: num(row.sgst_pct ?? from.sgst_pct),
    igst_pct: num(row.igst_pct ?? from.igst_pct),
  };
  const hasLocalTax = now.cgst_pct > 0 || now.sgst_pct > 0;
  const hasIgst = now.igst_pct > 0;
  const isWrongType = to.igst_pct > 0 ? hasLocalTax : hasIgst;
  const rates = isWrongType ? to : now;

  const base = num(row.amount) * (1 - num(discountPct) / 100);
  const cgst_amt = (base * rates.cgst_pct) / 100;
  const sgst_amt = (base * rates.sgst_pct) / 100;
  const igst_amt = (base * rates.igst_pct) / 100;

  return {
    ...row,
    ...rates,
    cgst_amt,
    sgst_amt,
    igst_amt,
    total: base + cgst_amt + sgst_amt + igst_amt,
  };
};
