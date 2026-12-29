import { useState } from "react";
// import { FiActivity, FiLoader } from "react-icons/fi";
import {
  FiActivity,
  FiArchive,
  FiTarget,
  FiLoader,
} from "react-icons/fi";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { useSelectedAOIStore } from "../hooks/useSelectedAOIStore";
import { useLayersStore } from "../../../store/useLayersStore";
import { useMapSidebarStore, COPERNICUS_SIDEBAR_INDEX } from "../hooks/useMapSidebarStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { usePlanStore } from "../hooks/usePlanStore";
import { useProductStore } from "../hooks/useproductStore";
import { useParameter } from "../hooks/useParameter";

import { exportAOIWithMapLibre, downloadFile } from "../../../utils/exportAOIGeoTIFF";
import { useRasterStore } from "../../analytics/store/useRasterStore";
import {
  isArchiveAndGeo3dOnlyUser,
  useAllowedServices,
} from "../../../utils/userAccessPermissions";

const AnalyticsButton = () => {
    const navigate = useNavigate();

    const [loading, setLoading] = useState(false);

    const user = useAuthStore((state) => state.user);
    const isArchiveAndGeo3dOnly = isArchiveAndGeo3dOnlyUser(user);
    const { hasService } = useAllowedServices();

    // Permission checks according to user/plan services
    const hasSearch = hasService("search");
    const hasAnalytics = !isArchiveAndGeo3dOnly && hasService("analytics");
    const hasTasking = !isArchiveAndGeo3dOnly && hasService("tasking");

    const selectedAOIId = useSelectedAOIStore((state) => state.selectedAOIId);

    const layers = useLayersStore((state) => state.layers);

    const addRaster = useRasterStore((state) => state.addRaster);
    const setFitRasterId = useRasterStore((state) => state.setFitRasterId);

    const { activeIndex, toggleArchive, toggleTasking, toggleCopernicus } = useMapSidebarStore();
    const selectedProvider = useProductStore((state) => state.selectedProvider);
    const { setTab } = useParameter();
    const isSentinelSelected =
        !isArchiveAndGeo3dOnly && selectedProvider?.toLowerCase() === "sentinel";

    const handleCopernicus = () => {
        setTab("none");
        toggleCopernicus();
    };

    const handleArchive = () => {
        if (!selectedAOIId) {
            toast.error("Please select an AOI first.");
            return;
        }
        toggleArchive();
    };

    const handleTasking = () => {
        if (!selectedAOIId) {
            toast.error("Please select an AOI first.");
            return;
        }
        toggleTasking();
    };

    const handleAnalytics = async () => {
        if (!selectedAOIId) {
            toast.error("Please select an AOI first.");

            return;
        }

        const selectedAOI = layers.find((layer) => layer.id === selectedAOIId);

        if (!selectedAOI) {
            toast.error("Selected AOI not found.");

            return;
        }

        try {
            setLoading(true);

            const filename = `${selectedAOI.label || "AOI"}-analytics.tif`.replace(
                /[^a-zA-Z0-9._-]/g,
                "_",
            );

            /*
             * IMPORTANT:
             *
             * OpenLayers map is NOT passed here.
             *
             * We pass the AOI GeoJSON and target filename.
             */
            const result = await exportAOIWithMapLibre({
                geojson: selectedAOI.geojson,
                filename,
            });

            // Optional direct download
            downloadFile(result.file, filename);

            const previewUrl = result.previewUrl || URL.createObjectURL(result.file);
            const rasterId = crypto.randomUUID();

            addRaster({
                id: rasterId,
                name: filename,
                type: "tiff",
                file: result.file,
                imageUrl: previewUrl,
                displayImageUrl: previewUrl,
                displayType: "original",
                extent: result.bbox,
                aoi: result.bbox,
                projection: "EPSG:4326",
                visible: true,
                opacity: 0.85,
                operations: [],
            });

            setFitRasterId(rasterId);

            navigate("/analytics");
        } catch (error) {
            console.error("Failed to generate analytics raster:", error);

            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to generate analytics raster.",
            );
        } finally {
            setLoading(false);
        }
    };

    if (!hasSearch && !hasAnalytics && !hasTasking) {
        return null;
    }

    const isArchiveOpen = activeIndex === 0;
    const isTaskingOpen = activeIndex === 1;
    const isCopernicusOpen = activeIndex === COPERNICUS_SIDEBAR_INDEX;

    return (
            <div
                className={`absolute bottom-20 z-30 flex -translate-x-1/2 items-center gap-2 transition-all duration-300 ${
                    activeIndex !== null
                        ? "hidden sm:flex sm:left-[calc((100%-378px)/2)] md:left-[calc((100%-425px)/2)] lg:left-[calc((100%-615px)/2)]"
                        : "left-1/2"
                }`}
            >
                {/* Archive (Search) */}
                {hasSearch && (
                    <button
                        type="button"
                        onClick={handleArchive}
                        disabled={loading || !selectedAOIId}
                        title={
                            !selectedAOIId
                                ? "Select an AOI first"
                                : isArchiveOpen
                                  ? "Close Archive Menu"
                                  : "Search Archive Data"
                        }
                        className={`flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold shadow-lg transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            isArchiveOpen
                                ? "border-primary bg-primary text-white hover:bg-[#1f4e57]"
                                : "border-gray-300 bg-white text-gray-700 hover:bg-cyan-50"
                        }`}
                    >
                        <FiArchive size={14} />
                        <span>Archive</span>
                    </button>
                )}

                {/* Analytics */}
                {hasAnalytics && (
                    <button
                        type="button"
                        onClick={handleAnalytics}
                        disabled={loading || !selectedAOIId}
                        title={
                            selectedAOIId
                                ? "Generate and download AOI GeoTIFF"
                                : "Select an AOI first"
                        }
                        className="flex h-9 items-center gap-1.5 rounded-full border border-gray-300 bg-white px-4 text-xs font-semibold text-gray-700 shadow-lg transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? (
                            <FiLoader size={14} className="animate-spin" />
                        ) : (
                            <FiActivity size={14} />
                        )}
                        <span>{loading ? "Generating..." : "Analytics"}</span>
                    </button>
                )}

                {/* Copernicus Analytics — Sentinel Provider Only */}
                {hasAnalytics && isSentinelSelected && (
                    <button
                        type="button"
                        onClick={handleCopernicus}
                        title={
                            isCopernicusOpen
                                ? "Close Copernicus Analytics"
                                : "Open Copernicus Analytics (Sentinel Only)"
                        }
                        className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold shadow-lg transition ${
                            isCopernicusOpen
                                ? "border-primary bg-primary text-white hover:bg-[#1f4e57]"
                                : "border-[#2c6671]/40 bg-white text-[#2c6671] hover:bg-[#EFFBFD]"
                        }`}
                    >
                        <FiActivity size={14} />
                        <span>Copernicus Analytics</span>
                        <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase ${
                                isCopernicusOpen
                                    ? "bg-white/20 text-white"
                                    : "bg-[#EFFBFD] text-[#2c6671]"
                            }`}
                        >
                            Sentinel
                        </span>
                    </button>
                )}

                {/* Tasking */}
                {hasTasking && (
                    <button
                        type="button"
                        onClick={handleTasking}
                        disabled={!selectedAOIId}
                        title={
                            !selectedAOIId
                                ? "Select an AOI first"
                                : isTaskingOpen
                                  ? "Close Tasking Menu"
                                  : "Create a new Tasking request"
                        }
                        className={`flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold shadow-lg transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            isTaskingOpen
                                ? "border-primary bg-primary text-white hover:bg-[#1f4e57]"
                                : "border-gray-300 bg-white text-gray-700 hover:bg-cyan-50"
                        }`}
                    >
                        <FiTarget size={14} />
                        <span>Tasking</span>
                    </button>
                )}
            </div>
        );
};

export default AnalyticsButton;