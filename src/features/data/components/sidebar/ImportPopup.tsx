import { toast } from "react-toastify";
import React, { useRef, useState } from "react";
import { Paperclip, X, Loader2 } from "lucide-react";
import { useLayersStore } from "../../../../store/useLayersStore";
import { useSelectedAOIStore } from "../../hooks/useSelectedAOIStore";
import { useMapStore } from "../../store/useMapStore";
import {
  parseGeospatialFile,
  validateImportedAoiLayers,
} from "../../../../utils/geospatialUtils";
import { logger } from "../../../../utils/logger";

interface ImportPopupProps {
  onClose: () => void;
}

const ALLOWED_EXTENSIONS = [
  ".shp",
  ".zip",
  ".kml",
  ".kmz",
  ".json",
  ".geojson",
  ".dbf",
  ".prj",
  ".shx",
  ".cpg",
];

const COMPANION_EXTENSIONS = [".dbf", ".prj", ".shx", ".cpg"];

export const ImportPopup: React.FC<ImportPopupProps> = ({ onClose }) => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFiles(Array.from(e.target.files));
      setImportError(null);
    }
  };

  const handleClearFile = () => {
    setSelectedFiles([]);
    setImportError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCancel = () => {
    handleClearFile();
    onClose();
  };

  const addLayers = useLayersStore((state) => state.addLayers);
  const setSelectedAOI = useSelectedAOIStore((state) => state.setSelectedAOI);
  const setSelectedLayerId = useMapStore((state) => state.setSelectedLayerId);
  const setFitLayerId = useMapStore((state) => state.setFitLayerId);

  const handleConfirm = async () => {
    if (selectedFiles.length === 0) {
      const msg = "Please select a file to import";
      setImportError(msg);
      toast.error(msg);
      return;
    }

    setImportError(null);
    setIsLoading(true);
    try {
      let totalImported = 0;
      let firstImportedLayerId: string | null = null;
      const errors: string[] = [];

      // Group files by base name to identify shapefiles and their companion files (.dbf, .prj, etc.)
      const filesByBaseName = new Map<string, Map<string, File>>();
      selectedFiles.forEach((file) => {
        const lastDotIndex = file.name.lastIndexOf(".");
        const baseName =
          lastDotIndex !== -1 ? file.name.substring(0, lastDotIndex).toLowerCase() : file.name.toLowerCase();
        const ext =
          lastDotIndex !== -1 ? file.name.substring(lastDotIndex).toLowerCase() : "";

        if (!filesByBaseName.has(baseName)) {
          filesByBaseName.set(baseName, new Map());
        }
        filesByBaseName.get(baseName)!.set(ext, file);
      });

      // Keep track of files handled as companion files so we don't process them again
      const consumedCompanionFiles = new Set<File>();

      // Process primary files
      for (const file of selectedFiles) {
        if (consumedCompanionFiles.has(file)) {
          continue;
        }

        const lastDotIndex = file.name.lastIndexOf(".");
        const ext =
          lastDotIndex !== -1 ? file.name.substring(lastDotIndex).toLowerCase() : "";
        const baseName =
          lastDotIndex !== -1 ? file.name.substring(0, lastDotIndex).toLowerCase() : file.name.toLowerCase();

        // If this is a companion file without a primary .shp in this import, alert user
        if (COMPANION_EXTENSIONS.includes(ext)) {
          const group = filesByBaseName.get(baseName);
          if (!group || !group.has(".shp")) {
            errors.push(
              `${file.name}: Shapefile companion file (${ext}) requires its corresponding .shp file.`,
            );
          }
          continue;
        }

        try {
          let content: string | ArrayBuffer;
          let companionOptions: { dbf?: ArrayBuffer; prj?: string; cpg?: string } | undefined;

          if (ext === ".kmz" || ext === ".zip") {
            content = await file.arrayBuffer();
          } else if (ext === ".shp") {
            content = await file.arrayBuffer();

            // Check if companion files (.dbf, .prj) exist in the selection
            const group = filesByBaseName.get(baseName);
            let prjFile; 
            if (group) {
              const dbfFile = group.get(".dbf");
              const prjFile = group.get(".prj");
              const cpgFile = group.get(".cpg");

              if (dbfFile) consumedCompanionFiles.add(dbfFile);
              if (prjFile) consumedCompanionFiles.add(prjFile);
              if (cpgFile) consumedCompanionFiles.add(cpgFile);

              const shxFile = group.get(".shx");
              if (shxFile) consumedCompanionFiles.add(shxFile);

              companionOptions = {
                dbf: dbfFile ? await dbfFile.arrayBuffer() : undefined,
                prj: prjFile ? await prjFile.text() : undefined,
                cpg: cpgFile ? await cpgFile.text() : undefined,
              };
            }
          // Yahan check lagaya hai ki agar prjFile missing hai
          if (!prjFile) {
            toast.warning(`Warning: .prj file is missing for ${file.name}. Map placement might be incorrect if the default projection doesn't match.`);
          }
          } else {
            // .kml, .json, .geojson
            content = await file.text();
          }

          const parsedLayers = await parseGeospatialFile(content, file.name, {
            shpCompanionFiles: companionOptions,
          });
          const validLayers = validateImportedAoiLayers(parsedLayers);

          const newLayers = addLayers(validLayers);
          if (!firstImportedLayerId && newLayers.length > 0) {
            firstImportedLayerId = newLayers[0].id;
          }
          totalImported += newLayers.length;
        } catch (err: any) {
          logger.error(`Error importing file ${file.name}:`, err);
          errors.push(`${file.name}: ${err.message || err}`);
        }
      }

      if (firstImportedLayerId) {
        setSelectedAOI(firstImportedLayerId);
        setSelectedLayerId(firstImportedLayerId);
        setFitLayerId(firstImportedLayerId);
      }

      if (totalImported > 0) {
        toast.success(
          `Successfully imported ${totalImported} layer${totalImported > 1 ? "s" : ""}.`,
        );
      }

      if (errors.length > 0) {
        setImportError(errors.join(" "));
        errors.forEach((err) => toast.error(err));
      }

      if (totalImported > 0) {
        handleClearFile();
        onClose();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const filesArray = Array.from(e.dataTransfer.files);
      const validFiles = filesArray.filter((file) => {
        const ext = "." + file.name.split(".").pop()?.toLowerCase();
        return ALLOWED_EXTENSIONS.includes(ext);
      });

      if (validFiles.length > 0) {
        setSelectedFiles(validFiles);
        setImportError(null);
        if (validFiles.length < filesArray.length) {
          toast.warning("Some files were skipped due to unsupported file type");
        }
      } else {
        const msg = "Invalid file type. Allowed: .shp, .zip, .kml, .kmz, .json, .geojson";
        setImportError(msg);
        toast.error(msg);
      }
    }
  };

  return (
    <div className="pointer-events-auto absolute -top-12 left-full z-50 ml-3 flex w-[calc(100vw-70px)] max-w-[360px] flex-col space-y-2 border border-gray-200 bg-white px-5 py-3 text-left shadow-2xl sm:w-[340px] md:w-[360px]">
      <div className="flex flex-col text-left">
        <span className="text-xs leading-relaxed text-gray-500 sm:text-[12px]">
          (Allowed File Types: .shp, .zip, .kml, .kmz, .json, .geojson)
        </span>
        <span className="text-xs leading-relaxed text-gray-700 sm:text-[12px]">
          Shapefile with Projection WGS84 EPSG:4326
        </span>
      </div>

      {/* File Selection Wrapper */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex h-10 cursor-pointer items-center overflow-hidden rounded-lg border bg-white transition-all sm:h-11 ${isDragging
            ? "border-primary bg-primary/5 border-dashed"
            : "focus-within:border-primary focus-within:ring-primary border-gray-200 focus-within:ring-1 hover:border-gray-300"
          }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".shp,.zip,.kml,.kmz,.json,.geojson,.dbf,.prj"
          className="hidden"
          multiple
        />
        {selectedFiles.length > 0 ? (
          <div className="flex flex-1 items-center justify-between overflow-hidden px-3 py-2 text-left text-xs font-medium text-ellipsis whitespace-nowrap text-gray-700 select-none sm:text-sm">
            <span className="truncate">
              {selectedFiles.length === 1
                ? selectedFiles[0].name
                : `${selectedFiles.length} files selected`}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleClearFile();
              }}
              className="rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden px-3 py-2 text-left text-xs text-ellipsis whitespace-nowrap text-gray-400 select-none sm:text-sm">
            Search File From Folder
          </div>
        )}
        <div className="bg-primary/5 hover:bg-primary/10 flex h-full items-center justify-center border-l border-gray-200 px-3.5 transition-colors">
          <Paperclip className="text-primary h-4 w-4" />
        </div>
      </div>

      {importError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs leading-snug text-red-700"
        >
          {importError}
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-1 flex items-center justify-start gap-3">
        <button
          type="button"
          onClick={handleCancel}
          className="border-primary text-primary hover:bg-primary/5 cursor-pointer rounded-full border bg-white px-5 py-1.5 text-xs font-semibold transition-all focus:outline-none sm:py-2 sm:text-[12px]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isLoading}
          className="bg-primary hover:bg-primary/90 cursor-pointer rounded-full px-7 py-1.5 text-xs font-semibold text-white transition-all focus:outline-none sm:py-2 sm:text-[12px] flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Importing...
            </>
          ) : (
            "Confirm"
          )}
        </button>
      </div>
    </div>
  );
};

export default ImportPopup;
