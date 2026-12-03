import React from "react";

export type CoordinateType = "lat" | "long";

export type DMSInput = {
  degree: number | string;
  minutes: number | string;
  seconds: number | string;
  direction: string;
};

interface BoundCoordinatesProps {
  upperLeft: {
    latitude: string;
    longitude: string;
  };

  lowerRight: {
    latitude: string;
    longitude: string;
  };

  setUpperLeft: React.Dispatch<
    React.SetStateAction<{
      latitude: string;
      longitude: string;
    }>
  >;

  setLowerRight: React.Dispatch<
    React.SetStateAction<{
      latitude: string;
      longitude: string;
    }>
  >;

  upperLeftLatDMS: DMSInput | null;
  upperLeftLonDMS: DMSInput | null;

  lowerRightLatDMS: DMSInput | null;
  lowerRightLonDMS: DMSInput | null;

  onBoundDecimalChange: (
    corner: "upperLeft" | "lowerRight",
    coordType: CoordinateType,
    value: string
  ) => void;

  onBoundDMSChange: (
    corner: "upperLeft" | "lowerRight",
    coordType: CoordinateType,
    field: keyof DMSInput,
    value: string
  ) => void;

  decimalRegex: RegExp;

  isValidBound: boolean;

  handleReset: () => void;
  handlePlotBound: () => void;
  onConfirm: () => void;
}

const BoundCoordinates: React.FC<BoundCoordinatesProps> = ({
  upperLeft,
  lowerRight,

  setUpperLeft,
  setLowerRight,

  upperLeftLatDMS,
  upperLeftLonDMS,

  lowerRightLatDMS,
  lowerRightLonDMS,

  onBoundDecimalChange,
  onBoundDMSChange,

  decimalRegex,

  isValidBound,

  handleReset,
  handlePlotBound,
  onConfirm,
}) => {
  return (
    <>
      <div className="px-2 py-1 text-[#3F3E3E]">
        <h2 className="mb-2 text-xs font-normal">Upper Left</h2>

        <div className="grid grid-cols-[55px_100px_50px_50px_50px_45px] items-center gap-1.5 text-[10px]">
          {/* Header */}
          <div></div>
          <div className="text-center font-medium">Degree Decimal(DD)</div>
          <div className="text-center font-medium">Degree °</div>
          <div className="text-center font-medium">Minutes '</div>
          <div className="text-center font-medium">Second "</div>
          <div className="text-center font-medium">DMS</div>

          {/* Latitude */}
          <div className="text-[11px] font-bold">Latitude</div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeft.latitude}
              onChange={(e) => onBoundDecimalChange("upperLeft", "lat", e.target.value)}
              placeholder="e.g. 26.5074"
              className="h-[22px] w-[80px] rounded border border-gray-300 px-1 text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeftLatDMS?.degree !== undefined ? upperLeftLatDMS.degree : ""}
              onChange={(e) => onBoundDMSChange("upperLeft", "lat", "degree", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeftLatDMS?.minutes !== undefined ? upperLeftLatDMS.minutes : ""}
              onChange={(e) => onBoundDMSChange("upperLeft", "lat", "minutes", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">'</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeftLatDMS?.seconds !== undefined ? upperLeftLatDMS.seconds : ""}
              onChange={(e) => onBoundDMSChange("upperLeft", "lat", "seconds", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">"</span>
          </div>

          <div className="flex items-center">
            <select
              value={upperLeftLatDMS?.direction || "N"}
              onChange={(e) => onBoundDMSChange("upperLeft", "lat", "direction", e.target.value)}
              className="h-[22px] w-[42px] rounded border border-gray-300 bg-white px-0.5 text-xs outline-none focus:border-primary"
            >
              <option value="N">N</option>
              <option value="S">S</option>
            </select>
          </div>

          {/* Longitude */}
          <div className="text-[11px] font-bold">Longitude</div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeft.longitude}
              onChange={(e) => onBoundDecimalChange("upperLeft", "long", e.target.value)}
              placeholder="e.g. 80.2345"
              className="h-[22px] w-[80px] rounded border border-gray-300 px-1 text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeftLonDMS?.degree !== undefined ? upperLeftLonDMS.degree : ""}
              onChange={(e) => onBoundDMSChange("upperLeft", "long", "degree", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeftLonDMS?.minutes !== undefined ? upperLeftLonDMS.minutes : ""}
              onChange={(e) => onBoundDMSChange("upperLeft", "long", "minutes", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">'</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={upperLeftLonDMS?.seconds !== undefined ? upperLeftLonDMS.seconds : ""}
              onChange={(e) => onBoundDMSChange("upperLeft", "long", "seconds", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">"</span>
          </div>

          <div className="flex items-center">
            <select
              value={upperLeftLonDMS?.direction || "E"}
              onChange={(e) => onBoundDMSChange("upperLeft", "long", "direction", e.target.value)}
              className="h-[22px] w-[42px] rounded border border-gray-300 bg-white px-0.5 text-xs outline-none focus:border-primary"
            >
              <option value="E">E</option>
              <option value="W">W</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-primary h-px w-full" />

      <div className="px-2 py-1 text-[#3F3E3E]">
        <h2 className="mb-2 text-xs font-normal">Lower Right </h2>

        <div className="grid grid-cols-[55px_100px_50px_50px_50px_45px] items-center gap-1.5 text-[10px]">
          {/* Header */}
          <div></div>
          <div className="text-center font-medium">Degree Decimal(DD)</div>
          <div className="text-center font-medium">Degree °</div>
          <div className="text-center font-medium">Minutes '</div>
          <div className="text-center font-medium">Second "</div>
          <div className="text-center font-medium">DMS</div>

          {/* Latitude */}
          <div className="text-[11px] font-bold">Latitude</div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRight.latitude}
              onChange={(e) => onBoundDecimalChange("lowerRight", "lat", e.target.value)}
              placeholder="e.g. 26.5074"
              className="h-[22px] w-[80px] rounded border border-gray-300 px-1 text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRightLatDMS?.degree !== undefined ? lowerRightLatDMS.degree : ""}
              onChange={(e) => onBoundDMSChange("lowerRight", "lat", "degree", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRightLatDMS?.minutes !== undefined ? lowerRightLatDMS.minutes : ""}
              onChange={(e) => onBoundDMSChange("lowerRight", "lat", "minutes", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">'</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRightLatDMS?.seconds !== undefined ? lowerRightLatDMS.seconds : ""}
              onChange={(e) => onBoundDMSChange("lowerRight", "lat", "seconds", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">"</span>
          </div>

          <div className="flex items-center">
            <select
              value={lowerRightLatDMS?.direction || "N"}
              onChange={(e) => onBoundDMSChange("lowerRight", "lat", "direction", e.target.value)}
              className="h-[22px] w-[42px] rounded border border-gray-300 bg-white px-0.5 text-xs outline-none focus:border-primary"
            >
              <option value="N">N</option>
              <option value="S">S</option>
            </select>
          </div>

          {/* Longitude */}
          <div className="text-[11px] font-bold">Longitude</div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRight.longitude}
              onChange={(e) => onBoundDecimalChange("lowerRight", "long", e.target.value)}
              placeholder="e.g. 80.2345"
              className="h-[22px] w-[80px] rounded border border-gray-300 px-1 text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRightLonDMS?.degree !== undefined ? lowerRightLonDMS.degree : ""}
              onChange={(e) => onBoundDMSChange("lowerRight", "long", "degree", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">°</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRightLonDMS?.minutes !== undefined ? lowerRightLonDMS.minutes : ""}
              onChange={(e) => onBoundDMSChange("lowerRight", "long", "minutes", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">'</span>
          </div>

          <div className="flex items-center gap-0.5">
            <input
              type="text"
              value={lowerRightLonDMS?.seconds !== undefined ? lowerRightLonDMS.seconds : ""}
              onChange={(e) => onBoundDMSChange("lowerRight", "long", "seconds", e.target.value)}
              placeholder="0"
              className="h-[22px] w-[42px] rounded border border-gray-300 px-1 text-center text-xs outline-none focus:border-primary"
            />
            <span className="text-[13px] font-medium text-gray-500">"</span>
          </div>

          <div className="flex items-center">
            <select
              value={lowerRightLonDMS?.direction || "E"}
              onChange={(e) => onBoundDMSChange("lowerRight", "long", "direction", e.target.value)}
              className="h-[22px] w-[42px] rounded border border-gray-300 bg-white px-0.5 text-xs outline-none focus:border-primary"
            >
              <option value="E">E</option>
              <option value="W">W</option>
            </select>
          </div>
        </div>
      </div>
      <div className="mt-2 rounded-md bg-gray-50 px-2 py-2 text-[10px] text-[#555]">
        <div className="mb-1 text-[11px] font-semibold">Coordinate Entry Guidelines:</div>

        <ul className="list-disc space-y-0.5 pl-4">
          <li>
            Enter coordinates in <b>Decimal Degree (DD)</b> format. Example: <b>23.55</b>
          </li>

          <li>
            <b>Upper Left</b> should represent the top-left corner of the area.
          </li>

          <li>
            <b>Lower Right</b> should represent the bottom-right corner of the area.
          </li>

          <li>
            Upper Left Latitude must be <b>greater</b> than Lower Right Latitude.
            <br />
            Example: 23.55 (UL) &gt; 20.55 (LR)
          </li>

          <li>
            Upper Left Longitude must be <b>less</b> than Lower Right Longitude.
            <br />
            Example: 73.55 (UL) &lt; 78.55 (LR)
          </li>

          <li>
            Latitude range: <b>-90 to 90</b>
          </li>

          <li>
            Longitude range: <b>-180 to 180</b>
          </li>

          <li>
            Negative values are allowed:
            <br />
            Latitude: -23.55 = South (S)
            <br />
            Longitude: -73.55 = West (W)
          </li>
        </ul>
      </div>
      <div className="flex items-center space-x-2 pt-1">
        <button
          type="button"
          onClick={handleReset}
          className="flex-1 cursor-pointer rounded-full border-none bg-gray-100 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-200 focus:outline-none"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 cursor-pointer rounded-full border-none bg-gray-100 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-200 focus:outline-none"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!isValidBound}
          onClick={handlePlotBound}
          className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition-colors ${
            isValidBound
              ? "bg-primary hover:bg-primary/90 cursor-pointer text-white"
              : "cursor-not-allowed bg-gray-200 text-gray-400"
          }`}
        >
          Draw
        </button>
      </div>
    </>
  );
};

export default BoundCoordinates;
