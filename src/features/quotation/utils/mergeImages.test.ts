import { describe, expect, it } from "vitest";
import { mergeImages } from "./mergeImages";

const product = (archiveKey: string, caption = archiveKey) => ({ archiveKey, caption, dataUrl: archiveKey, supportingfiles: [] });
const map = (dataUrl: string, caption = "Map Screenshot") => ({ dataUrl, caption, supportingfiles: [] });
const uploaded = { file: new File(["x"], "a.png"), caption: "mine", supportingfiles: [] };
const names = (images: any[]) => images.map((img) => img.caption);

describe("mergeImages", () => {
  it("adds one picture per product and keeps uploaded images", () => {
    expect(names(mergeImages([uploaded], [product("a"), product("b")]))).toEqual(["a", "b", "mine"]);
  });

  it("keeps the caption and attachments of a product that is already there", () => {
    const edited = { ...product("a", "my text"), supportingfiles: [{ fileType: "kml" }] };
    expect(mergeImages([edited], [product("a"), product("b")])[0]).toBe(edited);
  });

  it("removes the picture of a removed product", () => {
    expect(names(mergeImages([product("a"), product("b"), uploaded], [product("b")]))).toEqual(["b", "mine"]);
    expect(names(mergeImages([product("a")], []))).toEqual([]);
  });

  it("does not add an uploaded image twice", () => {
    expect(mergeImages([uploaded], [product("a"), uploaded])).toHaveLength(2);
  });

  it("replaces an old map screenshot but keeps its caption", () => {
    const [img] = mergeImages([map("old", "my map")], [map("new")]);
    expect(img).toMatchObject({ dataUrl: "new", caption: "my map" });
  });
});
