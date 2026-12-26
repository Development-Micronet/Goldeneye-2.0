import { beforeEach, describe, expect, it, vi } from "vitest";
import { GetTechspec } from "../api/Techspec";
import { fetchTechspecImages, getTechspecFamily } from "./techspecImages";

vi.mock("../api/Techspec", () => ({ GetTechspec: vi.fn() }));

/** Backend stand-in: accent-sensitive "contains" search that errors when nothing matches. */
const serve = (images: any[]) =>
  vi.mocked(GetTechspec).mockImplementation(async (name = "") => {
    const found = images.filter((i) => i.product_name.toLowerCase().includes(name.toLowerCase()));
    if (!found.length) throw { response: { status: 404 } };
    return found;
  });

const ids = async (names: string[]) => (await fetchTechspecImages(names)).map((i) => i.id);

describe("techspec images", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["Pléiades Neo-0.3m", "pleiades neo"],
    ["Pleiades-Neo-0.5m-MONO", "pleiades neo"],
    ["Pléiades-0.5m", "pleiades"],
    ["SPOT 1.5-m", "spot"],
    ["UK-DMC2-22m", "uk dmc2"],
    ["WorldDEM NEO -DSM", "worlddem neo"],
    ["E30 -DSM", "e30"],
    ["", ""],
  ])("%s -> %s", (name, family) => expect(getTechspecFamily(name)).toBe(family));

  it("shows one Pléiades Neo image for 0.3m and 0.5m items", async () => {
    serve([
      { id: 1, product_name: "Pléiades" },
      { id: 2, product_name: "Pléiades Neo" },
    ]);
    expect(await ids(["Pléiades Neo-0.3m", "Pléiades Neo-0.5m"])).toEqual([2]);
    expect(await ids(["Pléiades-0.5m"])).toEqual([1]);
    expect(await ids(["Pléiades-0.5m", "Pleiades-Neo-0.3m"])).toEqual([1, 2]);
  });

  it("uses one upload when 0.3m and 0.5m images were uploaded separately", async () => {
    serve([
      { id: 1, product_name: "Pleiades-Neo-0.3m" },
      { id: 2, product_name: "Pleiades-Neo-0.5m" },
    ]);
    expect(await ids(["Pléiades Neo-0.3m", "Pléiades Neo-0.5m"])).toEqual([1]);
  });

  it("still returns other products when one has no image", async () => {
    serve([{ id: 3, product_name: "SPOT" }]);
    expect(await ids(["Pléiades Neo-0.3m", "SPOT-6-1.5m"])).toEqual([3]);
  });
});
