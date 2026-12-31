import { describe, expect, it } from "vitest";
import { buildPreviewHTML } from "../assets/preview/Preview";
import { gstRatesFor, isVatCompany, moveRowToGst, withSavedVat } from "./gst";

const DUBAI = "MICRONET SPACETECH DWC-LLC";
const local = gstRatesFor("India", "Maharashtra", "MICRONET SOLUTIONS");
const igst = gstRatesFor("India", "Gujarat", "MICRONET SPACETECH LLP");
const vat = gstRatesFor("India", "Maharashtra", DUBAI);
const row = { amount: 1000 };

describe("VAT of the Dubai company", () => {
  it("only DWC-LLC has VAT, for clients in every country", () => {
    expect(isVatCompany(DUBAI)).toBe(true);
    expect(isVatCompany("MICRONET SPACETECH LLP")).toBe(false);
    expect(vat).toEqual({ cgst_pct: 0, sgst_pct: 0, igst_pct: 0, vat_pct: 5 });
    expect(gstRatesFor("United Arab Emirates", "", DUBAI)).toEqual(vat);
    expect(local).toEqual({ cgst_pct: 9, sgst_pct: 9, igst_pct: 0, vat_pct: 0 });
    expect(igst.igst_pct).toBe(18);
  });

  it("replaces GST by VAT and back, never both", () => {
    const dubai = moveRowToGst(row, local, vat, 10);
    expect(dubai).toMatchObject({ cgst_pct: 0, sgst_pct: 0, igst_pct: 0, vat_pct: 5, vat_amt: 45, total: 945 });
    expect(moveRowToGst(dubai, vat, igst)).toMatchObject({ igst_pct: 18, vat_pct: 0, total: 1180 });
  });

  it("keeps a typed VAT when only the client's place changes", () => {
    expect(moveRowToGst({ ...row, ...vat, vat_pct: 0 }, vat, vat).total).toBe(1000);
  });

  it("keeps the tax of a saved quotation, also when the server sends no VAT rate", () => {
    const saved = { from_company: DUBAI, country: "India", state: "Maharashtra", discount: "10" };
    const open = (rates: object, quotation: object) =>
      withSavedVat([{ ...row, ...rates }], { ...saved, ...quotation })[0];

    expect(open({}, { total_amount: "900.00" })).toMatchObject({ vat_pct: 0, total: 900 });
    expect(open({}, { total_amount: "945.00" })).toMatchObject({ vat_pct: 5, total: 945 });
    expect(open({ total: 945 }, {})).toMatchObject({ vat_pct: 5, total: 945 });
    expect(open({ vat_pct: 0 }, { total_amount: "945.00" }).vat_pct).toBe(0);
    expect(open({ amount: 0 }, {}).vat_pct).toBe(5);
    // Saved with GST, before VAT was added
    expect(open(local, { total_amount: "1062.00" })).toMatchObject({ ...vat, total: 945 });
    expect(open(local, { from_company: "MICRONET SOLUTIONS" })).toEqual({ ...row, ...local });
  });

  it("shows VAT and no GST in the PDF", () => {
    const pdf = (from_company: string, rates: object) =>
      buildPreviewHTML({
        from_company,
        items: [{ item: "SPOT", area: 25, price: 40, amount: 1000, techSpecs: [], ...rates }],
        extraImages: [],
        terms_and_specifications: [],
        techspecimage: [],
      } as any);
    const dubai = pdf(DUBAI, vat);
    expect(dubai).toContain("VAT Calculation");
    expect(dubai).toContain("Total (incl. VAT)");
    expect(dubai).toContain("1,050.00");
    expect(dubai).not.toMatch(/[CSI]GST @|GST Calculation/);
    expect(pdf("MICRONET SOLUTIONS", local)).toContain("GST Calculation");
  });
});
