import { useState } from "react";
import { FiX } from "react-icons/fi";
import AttachmentRow from "./AttachmentRow";

interface SupportingFile {
  name: string;
  fileType: "kml" | "html" | "jpg";
  file?: File;
  url?: string;
}

interface ImageData {
  dataUrl: string;
  caption?: string;
  supportingfiles?: SupportingFile[];
}

interface ImageCardProps {
  img: ImageData;
  index: number;
  total: number;
  inputCls?: string;
  removeImage: (index: number) => void;
  updateCaption: (index: number, caption: string) => void;
  attachFile: (index: number, file: File, type: "kml" | "html" | "jpg") => void;
  detachFile: (index: number, type: "kml" | "html" | "jpg") => void;
  allowfile?: ("kml" | "html" | "jpg")[];
}

const ImageCard: React.FC<ImageCardProps> = ({
  img,
  index,
  total,
  inputCls = "",
  removeImage,
  updateCaption,
  attachFile,
  detachFile,
  allowfile = ["kml", "html", "jpg"],
}) => {
  const [showZoom, setShowZoom] = useState<boolean>(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    const rect = e.currentTarget.getBoundingClientRect();

    setZoomPos({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <>
      {/* CARD */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md">
        {/* IMAGE + TOP-RIGHT REMOVE */}
        <div
          className="group relative cursor-zoom-in"
          onMouseEnter={() => setShowZoom(true)}
          onMouseLeave={() => setShowZoom(false)}
          onMouseMove={handleMouseMove}
        >
          <img
            src={img.dataUrl}
            alt={img.caption || `Image ${index + 1}`}
            className="h-32 w-full object-cover"
          />

          <button
            type="button"
            onClick={() => removeImage(index)}
            className="absolute top-2 right-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-600"
            title="Remove Image"
          >
            <FiX className="h-3.5 w-3.5" />
          </button>

          <div className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-[2px] text-xs text-white">
            {index + 1}/{total}
          </div>
        </div>

        {/* BODY */}
        <div className="space-y-2 p-2">
          {/* CAPTION */}
          <input
            className={`${inputCls} w-full rounded border px-2 py-1 text-[13px] outline-none focus:ring-1 focus:ring-gray-300`}
            value={img.caption || ""}
            placeholder="Add caption..."
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              updateCaption(index, e.target.value)
            }
          />

          {/* FILE ATTACHMENTS */}
          {allowfile.length > 0 && (
            <div className="divide-y divide-gray-100 rounded-md border border-gray-200">
              {allowfile.map((type) => {
                const attached = img.supportingfiles?.find((f) => f.fileType === type);
                return (
                  <AttachmentRow
                    key={type}
                    type={type}
                    name={attached?.name}
                    url={attached?.url}
                    file={attached?.file}
                    onPick={(file) => attachFile(index, file, type)}
                    onRemove={attached && (() => detachFile(index, type))}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ZOOM */}
      {showZoom && (
        <div className="fixed right-6 bottom-20 z-[9999] h-[380px] w-[380px] overflow-hidden rounded-xl border bg-black shadow-xl">
          <div className="bg-black/80 p-2 text-xs text-white">
            {img.caption || `Image ${index + 1}`}
          </div>

          <div
            className="h-full w-full"
            style={{
              backgroundImage: `url(${img.dataUrl})`,
              backgroundRepeat: "no-repeat",
              backgroundSize: "300%",
              backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
            }}
          />
        </div>
      )}
    </>
  );
};

export default ImageCard;
