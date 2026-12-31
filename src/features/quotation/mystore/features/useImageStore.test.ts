import { beforeEach, expect, it } from "vitest";
import { useImageStore } from "./useImageStore";

const store = () => useImageStore.getState();

beforeEach(() => store().clearImages());

it("remembers a deleted picture until its product leaves the quotation", () => {
  store().rememberDeletedPicture("area1|a");
  store().forgetDeletedPictures(["area1|a", "area1|b"]);
  expect(store().deletedPictures).toEqual(["area1|a"]);
  store().forgetDeletedPictures(["area1|b"]);
  expect(store().deletedPictures).toEqual([]);
});

it("starts the next quotation without deleted pictures", () => {
  store().rememberDeletedPicture("area1|a");
  store().clearImages();
  expect(store().deletedPictures).toEqual([]);
});
