import {
  FiExternalLink,
  FiImage,
  FiMapPin,
  FiCode,
  FiPlus,
  FiRefreshCw,
  FiX,
} from "react-icons/fi";

export type AttachmentType = "kml" | "html" | "jpg";

const TYPES = {
  kml: { label: "KML", accept: ".kml,.kmz", icon: FiMapPin, color: "bg-green-50 text-green-700" },
  html: { label: "HTML", accept: ".html,.htm", icon: FiCode, color: "bg-blue-50 text-blue-700" },
  jpg: {
    label: "Image",
    accept: ".jpg,.jpeg,.png",
    icon: FiImage,
    color: "bg-purple-50 text-purple-700",
  },
};

interface AttachmentRowProps {
  type: AttachmentType;
  /** Name of the attached file. Empty: nothing attached yet. */
  name?: string;
  /** Link to open a file that is already saved. */
  url?: string;
  disabled?: boolean;
  onPick: (file: File) => void;
  onRemove?: () => void;
}

/** One line per file type: its icon, the file name, and the buttons to add, replace or remove it. */
export default function AttachmentRow({
  type,
  name,
  url,
  disabled = false,
  onPick,
  onRemove,
}: AttachmentRowProps) {
  const { label, accept, icon: Icon, color } = TYPES[type];

  const input = (
    <input
      type="file"
      accept={accept}
      className="hidden"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onPick(file);
        e.target.value = ""; // so the same file can be chosen again
      }}
    />
  );
  const iconButton = "shrink-0 cursor-pointer rounded p-1 text-gray-400 transition-colors";

  return (
    <div className="flex h-8 items-center gap-2 px-2">
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded ${color}`}
        title={label}
      >
        <Icon className="h-3 w-3" />
      </span>

      <span
        className={`min-w-0 flex-1 truncate text-xs ${name ? "font-medium text-gray-800" : "text-gray-500"}`}
        title={name}
      >
        {name || label}
      </span>

      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          title={`Open ${label}`}
          className={`${iconButton} hover:bg-gray-100 hover:text-[#2c6671]`}
        >
          <FiExternalLink className="h-3.5 w-3.5" />
        </a>
      )}

      {!disabled &&
        (name ? (
          <label
            title={`Replace ${label}`}
            className={`${iconButton} hover:bg-gray-100 hover:text-[#2c6671]`}
          >
            <FiRefreshCw className="h-3.5 w-3.5" />
            {input}
          </label>
        ) : (
          <label
            title={`Add ${label}`}
            className="flex shrink-0 cursor-pointer items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-semibold text-[#2c6671] transition-colors hover:bg-[#2c6671]/10"
          >
            <FiPlus className="h-3 w-3" /> Add
            {input}
          </label>
        ))}

      {!disabled && onRemove && (
        <button
          type="button"
          onClick={onRemove}
          title={`Remove ${label}`}
          className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
        >
          <FiX className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
