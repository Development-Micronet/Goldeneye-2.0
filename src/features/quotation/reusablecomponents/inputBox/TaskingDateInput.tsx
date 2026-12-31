import { useState } from "react";

interface TaskingDateInputProps {
  value?: string;
  onChange: (date: string) => void;
  className?: string;
}

/**
 * A date from the calendar is saved at once, a typed date when the user leaves the box: the date
 * is part of the group of the row, and a half typed date would move the row to another group.
 */
export function TaskingDateInput({ value = "", onChange, className }: TaskingDateInputProps) {
  // null when the user is not typing
  const [text, setText] = useState<string | null>(null);

  return (
    <input
      type="date"
      aria-label="Tasking date"
      className={className}
      value={text ?? value}
      min={new Date().toISOString().split("T")[0]}
      onKeyDown={() => setText((typed) => typed ?? value)}
      onChange={(e) => (text === null ? onChange(e.target.value) : setText(e.target.value))}
      onBlur={() => {
        if (text !== null && text !== value) onChange(text);
        setText(null);
      }}
    />
  );
}
