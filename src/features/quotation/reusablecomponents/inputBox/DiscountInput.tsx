import { useState } from "react";

interface DiscountInputProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

/**
 * Percentage input (0-100). Keeps the typed text separately from the number so the
 * box can be empty or hold a partial value like "7." while the user is typing.
 */
export function DiscountInput({ value, onChange, className }: DiscountInputProps) {
  const [text, setText] = useState(value ? String(value) : "");

  // Show the new value if it was changed from outside, e.g. a saved quotation loading.
  const shown = (parseFloat(text) || 0) === value ? text : value ? String(value) : "";

  const handleChange = (raw: string) => {
    if (!/^\d*\.?\d{0,2}$/.test(raw)) return;
    const next = parseFloat(raw) > 100 ? "100" : raw;
    setText(next);
    onChange(parseFloat(next) || 0);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label="Discount percentage"
      className={className}
      value={shown}
      placeholder="0"
      onChange={(e) => handleChange(e.target.value)}
    />
  );
}
