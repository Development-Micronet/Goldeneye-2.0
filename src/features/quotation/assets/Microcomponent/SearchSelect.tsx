import { useEffect, useId, useRef, useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import { CLS } from "../../Shared/Quotation";

type SearchSelectProps = {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  /** Also keeps a text that is not in the list */
  allowOther?: boolean;
  disabled?: boolean;
  placeholder?: string;
};

/** Lower case and without accents, so "rajgurunagar" finds "Rājgurunagar" */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** Dropdown that can be searched by typing. The value changes on choosing or leaving the box, not on each key. */
export function SearchSelect({
  label,
  value,
  options,
  onChange,
  allowOther = false,
  disabled,
  placeholder,
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null); // null: nothing typed, the full list is shown
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const search = plain(text ?? "");
  const match = options.find((o) => plain(o) === search);
  const startsWith = (o: string) => plain(o).startsWith(search);
  const found = options.filter((o) => plain(o).includes(search));
  const shown = search
    ? [...found.filter(startsWith), ...found.filter((o) => !startsWith(o))]
    : options;

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const show = () => {
    if (open) return;
    setActive(options.indexOf(value));
    setOpen(true);
  };

  const choose = (next: string) => {
    if (next !== value) onChange(next);
    setText(null);
    setOpen(false);
  };

  const handleBlur = () => {
    if (text === null) setOpen(false);
    else if (!search) choose("");
    else choose(match ?? (allowOther ? text.trim() : value));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      const next = active + (e.key === "ArrowDown" ? 1 : -1);
      setActive(Math.max(0, Math.min(shown.length - 1, next)));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (shown[active]) choose(shown[active]);
      else handleBlur();
    } else if (e.key === "Escape") {
      setText(null);
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        autoComplete="off"
        className={`${CLS.input} pr-8 disabled:cursor-not-allowed`}
        value={text ?? value}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={show}
        onClick={(e) => {
          show();
          if (text === null) e.currentTarget.select(); // typing replaces the old value
        }}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          setText(e.target.value);
          setActive(allowOther || !e.target.value.trim() ? -1 : 0);
          setOpen(true);
        }}
      />
      <FiChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-gray-500" />

      {open && !disabled && (
        // Keeps the focus in the box, so a click in the list is not lost
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-full right-0 z-50 mt-1 w-full min-w-40 overflow-hidden rounded-md border border-gray-200 bg-white text-[13px] text-gray-800 shadow-lg"
        >
          <ul id={listId} role="listbox" ref={listRef} className="max-h-52 overflow-y-auto">
            {shown.map((option, i) => (
              <li
                key={option}
                role="option"
                aria-selected={option === value}
                onClick={() => choose(option)}
                className={`cursor-pointer px-3 py-1.5 hover:bg-[#2c6671]/10 ${
                  i === active ? "bg-[#2c6671]/10" : ""
                } ${option === value ? "font-semibold text-[#2c6671]" : ""}`}
              >
                {option}
              </li>
            ))}
          </ul>
          {allowOther && text && search && !match ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => choose(text.trim())}
              className="w-full cursor-pointer border-t border-gray-100 px-3 py-1.5 text-left font-semibold text-[#2c6671] hover:bg-[#2c6671]/10"
            >
              Use &quot;{text.trim()}&quot;
            </button>
          ) : (
            !shown.length && (
              <p className="px-3 py-1.5 text-gray-500">
                {allowOther ? `Type the ${label.toLowerCase()} name` : "Not found"}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
