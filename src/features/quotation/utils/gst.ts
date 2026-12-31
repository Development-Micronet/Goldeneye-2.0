const MAHARASHTRA = "Maharashtra";
const UAE_VAT = 5;

/** The Dubai company charges UAE VAT. The Indian companies charge GST. */
export const isVatCompany = (company?: string) => /DWC[-\s]?LLC/i.test(company ?? "");

export interface GstRates {
  cgst_pct: number;
  sgst_pct: number;
  igst_pct: number;
  /** Only for the Dubai company, which has no GST. */
  vat_pct: number;
}

/**
 * Tax of a new product row. The Dubai company: VAT, for every client. The others: Maharashtra (or
 * no state yet) is CGST + SGST, other states and other countries are IGST.
 */
export const gstRatesFor = (country: string, state: string, company = ""): GstRates => {
  if (isVatCompany(company)) return { cgst_pct: 0, sgst_pct: 0, igst_pct: 0, vat_pct: UAE_VAT };
  const isInterState =
    (country !== "" && country !== "India") || (state !== "" && state !== MAHARASHTRA);
  return isInterState
    ? { cgst_pct: 0, sgst_pct: 0, igst_pct: 18, vat_pct: 0 }
    : { cgst_pct: 9, sgst_pct: 9, igst_pct: 0, vat_pct: 0 };
};

const num = (value: any) => parseFloat(value) || 0;

export const hasGst = (row: any): boolean =>
  [row.cgst_pct, row.sgst_pct, row.igst_pct].some((rate) => num(rate) > 0);

/**
 * Moves one product row to the GST of the new place and calculates its amounts again.
 * A rate typed by the user stays when it still fits: 0% everywhere, or IGST 5% from one
 * state to another. A row of the wrong tax type gets the new rates, and so does every row when
 * the company changes between GST and VAT.
 */
export const moveRowToGst = (row: any, from: GstRates, to: GstRates, discountPct = 0): any => {
  const now = {
    cgst_pct: num(row.cgst_pct ?? from.cgst_pct),
    sgst_pct: num(row.sgst_pct ?? from.sgst_pct),
    igst_pct: num(row.igst_pct ?? from.igst_pct),
    vat_pct: num(row.vat_pct ?? from.vat_pct),
  };
  const hasLocalTax = now.cgst_pct > 0 || now.sgst_pct > 0;
  const hasIgst = now.igst_pct > 0;
  const isVat = to.vat_pct > 0;
  const isWrongType = isVat
    ? from.vat_pct === 0 || hasLocalTax || hasIgst
    : from.vat_pct > 0 || now.vat_pct > 0 || (to.igst_pct > 0 ? hasLocalTax : hasIgst);
  const rates = isWrongType ? to : now;

  const base = num(row.amount) * (1 - num(discountPct) / 100);
  const cgst_amt = (base * rates.cgst_pct) / 100;
  const sgst_amt = (base * rates.sgst_pct) / 100;
  const igst_amt = (base * rates.igst_pct) / 100;
  const vat_amt = (base * rates.vat_pct) / 100;

  return {
    ...row,
    ...rates,
    cgst_amt,
    sgst_amt,
    igst_amt,
    vat_amt,
    total: base + cgst_amt + sgst_amt + igst_amt + vat_amt,
  };
};

/**
 * The rows of a saved quotation. For the Dubai company, rows saved with GST, before VAT was added,
 * get VAT. The other rows keep their tax: a quotation made with 0% stays at 0%. When the server
 * sends no VAT rate, the saved total shows if VAT was in it.
 */
export const withSavedVat = (rows: any[], quotation: any): any[] => {
  if (!isVatCompany(quotation.from_company)) return rows;
  const gst = gstRatesFor(quotation.country ?? "India", quotation.state ?? "");
  const vat = gstRatesFor("", "", quotation.from_company);
  const discountPct = num(quotation.discount);

  const sum = (field: string) => rows.reduce((total, row) => total + num(row[field]), 0);
  const base = sum("amount") * (1 - discountPct / 100);
  const taxInTotal = ((num(quotation.total_amount) || sum("total")) / base - 1) * 100;
  const hadVat = !rows.some(hasGst) && Math.abs(taxInTotal - vat.vat_pct) < 0.5;
  // Without prices there is no total yet: the normal rate
  const savedVat =
    base === 0 || hadVat ? vat.vat_pct : num(quotation.vat_pct ?? quotation.vat);

  return rows.map((row) => {
    if (hasGst(row)) return moveRowToGst(row, gst, vat, discountPct);
    if (row.vat_pct !== undefined) return row;
    return moveRowToGst({ ...row, vat_pct: savedVat }, vat, vat, discountPct);
  });
};
