import { useState } from "react";

interface ProductNameInputProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Saves the name when the user leaves the box. The name decides the group of the row, so saving
 * every key would move the row to another group while typing.
 */
export function ProductNameInput({ value, onChange, className }: ProductNameInputProps) {
  // null when the user is not typing
  const [text, setText] = useState<string | null>(null);

  return (
    <input
      className={className}
      value={text ?? value}
      placeholder="Product name / description"
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onBlur={() => {
        if (text !== null && text !== value) onChange(text);
        setText(null);
      }}
    />
  );
}
