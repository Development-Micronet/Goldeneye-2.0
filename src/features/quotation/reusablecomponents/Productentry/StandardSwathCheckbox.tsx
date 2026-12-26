import { getSwath, isSwathSpec, STANDARD_SWATH } from "../../utils/Buildtechnicalspecification";

interface Props {
  itemName: string;
  spec: string;
  onChange: (spec: string) => void;
}

/** Next to the swath row: "Swath: Standard" instead of the swath of the product. */
export default function StandardSwathCheckbox({ itemName, spec, onChange }: Props) {
  const productSwath = getSwath(itemName);
  if (!isSwathSpec(spec) || productSwath === STANDARD_SWATH) return null;

  return (
    <label className="flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-gray-700">
      <input
        type="checkbox"
        checked={spec === STANDARD_SWATH}
        onChange={(e) => onChange(e.target.checked ? STANDARD_SWATH : productSwath)}
        className="h-3 w-3 accent-[#2c6671]"
      />
      Standard
    </label>
  );
}
