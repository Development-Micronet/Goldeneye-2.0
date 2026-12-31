import { useRef } from "react";

interface SpecInputProps {
  value: string;
  onChange: (value: string) => void;
  /** The user leaves the line after changing it. */
  onFinish: () => void;
  className?: string;
}

/** One line of the technical specifications. */
export function SpecInput({ value, onChange, onFinish, className }: SpecInputProps) {
  const before = useRef(value);

  return (
    <input
      className={className}
      value={value}
      placeholder="e.g. Resolution: 0.5m"
      onFocus={() => {
        before.current = value;
      }}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        if (value !== before.current) onFinish();
      }}
    />
  );
}
