import { useEffect } from "react";
import { createPortal } from "react-dom";

interface CaptureProgressProps {
  current: number;
  total: number;
  onCancel: () => void;
}

/** Covers the page while the product pictures are taken, so a click cannot move the map. */
export default function CaptureProgress({ current, total, onCancel }: CaptureProgressProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <div
      data-hide-in-picture
      className="fixed inset-0 z-[9998] flex cursor-wait items-start justify-center pt-36"
    >
      <div
        role="status"
        className="flex items-center gap-3 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-gray-800 shadow-xl"
      >
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#2c6671] border-t-transparent" />
        Taking picture {current} of {total} - waiting for the full image
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-100"
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body,
  );
}
