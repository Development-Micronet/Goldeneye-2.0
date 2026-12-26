import { describe, expect, it } from "vitest";
import { buildPreviewHTML, productTypeLabel } from "./Preview";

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

describe("product type next to the name", () => {
  it.each([
    [{ item: "Pléiades-0.5m", acquisition_mode: "mono" }, "ARCHIVAL · MONO"],
    [{ item: "Pléiades-0.5m", task_type: "Archival", acquisition_mode: "stereo" }, "ARCHIVAL · STEREO"],
    [{ item: "Pléiades-0.5m", task_type: "tasking", acquisition_mode: "tristereo" }, "TASKING · TRISTEREO"],
    [{ item: "Pleiades-0.5m-STEREO", task_type: "tasking" }, "TASKING · STEREO"],
    [{ item: "Pleiades Tri-Stereo", acquisition_mode: "mono" }, "ARCHIVAL · TRISTEREO"],
    [{ item: "SPOT-1.5m" }, "ARCHIVAL"],
    [{ item: "DMC", acquisition_mode: "32m" }, "ARCHIVAL"],
  ])("%o", (item, label) => {
    expect(productTypeLabel(item)).toBe(label);
    expect(render({}, [{ area: 25, price: 1, amount: 25, ...item }] as any)).toContain(`${label}</span>`);
  });
});
