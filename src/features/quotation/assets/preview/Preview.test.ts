import { describe, expect, it } from "vitest";
import { buildPreviewHTML } from "./Preview";

const render = (extra = {}, items = [{ item: "SPOT-6", area: 25, price: 1, amount: 25 }]) =>
  (buildPreviewHTML as any)({
    from_company: "Micronet Solutions",
    items,
    terms_and_specifications: [],
    ...extra,
  }) as string;

describe("quotation signature and stamp", () => {
  it.each([[{}], [{ verified: undefined }], [{ verified: false }]])("hidden for %o", (extra) => {
    const html = render(extra);
    expect(html).not.toContain('alt="Signature"');
    expect(html).not.toContain('alt="Stamp"');
    expect(html).toContain("Signature will be provided after order confirmation.");
  });

  it("shown once verified", () => {
    const html = render({ verified: true });
    expect(html).toContain('alt="Signature"');
    expect(html).toContain('alt="Stamp"');
  });
});
