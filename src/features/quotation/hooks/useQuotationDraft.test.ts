import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { clearDraft, getDraft, useDraftState } from "./useQuotationDraft";

const KEY = "user|create";
const openForm = () => renderHook(() => useDraftState<string[]>(KEY, "images", []));

beforeEach(() => clearDraft(KEY));

it("still has its value after visiting another page", () => {
  const form = openForm();
  act(() => form.result.current[1](["logo.png"]));
  form.unmount();
  expect(openForm().result.current[0]).toEqual(["logo.png"]);
});

it("gives nothing of a submitted quotation to the next one", () => {
  const form = openForm();
  act(() => form.result.current[1](["logo.png"]));
  clearDraft(KEY); // submitted
  // The form is still open for a moment, and changes
  act(() => form.result.current[1](["logo.png", "map.png"]));
  expect(getDraft(KEY)).toBeUndefined();
  form.unmount();

  const next = openForm();
  expect(next.result.current[0]).toEqual([]);
  act(() => next.result.current[1](["new.png"]));
  expect(getDraft(KEY)).toEqual({ images: ["new.png"] });
});
