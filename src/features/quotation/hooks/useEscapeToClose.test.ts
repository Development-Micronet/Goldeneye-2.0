import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useEscapeToClose } from "./useEscapeToClose";

const press = (doc: Document, key: string) => doc.dispatchEvent(new KeyboardEvent("keydown", { key }));

it("closes on Esc only while open, including from inside the iframe", () => {
  const onClose = vi.fn();
  const { result, rerender } = renderHook(({ open }) => useEscapeToClose(open, onClose), {
    initialProps: { open: false },
  });
  press(document, "Escape");
  expect(onClose).not.toHaveBeenCalled();

  rerender({ open: true });
  press(document, "Enter");
  expect(onClose).not.toHaveBeenCalled();
  press(document, "Escape");
  expect(onClose).toHaveBeenCalledTimes(1);

  const iframeDoc = document.implementation.createHTMLDocument();
  result.current({ currentTarget: { contentDocument: iframeDoc } } as any);
  press(iframeDoc, "Escape");
  expect(onClose).toHaveBeenCalledTimes(2);
});
