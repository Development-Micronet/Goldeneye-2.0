import { useState } from "react";

interface PriceInputProps {
  value: number | string | undefined;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Keeps the typed text separately from the price, so the box can be empty while typing and the
 * "0" does not come back. It is a text box: scrolling the page cannot change the price.
 */
export function PriceInput({ value, onChange, className }: PriceInputProps) {
  // null when the user is not typing
  const [text, setText] = useState<string | null>(null);

  const handleChange = (raw: string) => {
    const next = raw.replace(/[₹,\s]/g, ""); // allows a pasted "₹ 1,200"
    if (!/^\d*\.?\d*$/.test(next)) return;
    setText(next);
    onChange(String(parseFloat(next) || 0));
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label="Price per sqkm"
      className={className}
      value={text ?? String(value || 0)}
      placeholder="0.00"
      onFocus={() => setText(Number(value) ? String(value) : "")}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={() => setText(null)}
    />
  );
}
