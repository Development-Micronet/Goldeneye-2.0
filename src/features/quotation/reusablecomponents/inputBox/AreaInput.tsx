import { useState } from "react";

interface AreaInputProps {
  /** The saved area. Below the minimum, the box shows the minimum. */
  value: number;
  /** Smallest area that can be ordered, 0 when there is no minimum. */
  min: number;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Keeps the typed text separately from the area, so the minimum does not replace
 * a half typed number: the "1" of "100" must not become 25.
 */
export function AreaInput({ value, min, onChange, className = "" }: AreaInputProps) {
  // null when the user is not typing
  const [text, setText] = useState<string | null>(null);

  const area = text === null ? value : parseFloat(text) || 0;
  const isBelowMin = area > 0 && area < min;

  return (
    <>
      <input
        type="number"
        min={min}
        aria-label="Area"
        className={`${className} ${isBelowMin ? "border-amber-400 bg-amber-50" : ""}`}
        value={text ?? (isBelowMin ? min : value)}
        placeholder={min ? `Min ${min}` : "0"}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value);
        }}
        onBlur={() => setText(null)}
      />
      {isBelowMin && (
        <div className="text-[11px] font-semibold text-amber-600">↳ Will use {min} sqkm</div>
      )}
    </>
  );
}
