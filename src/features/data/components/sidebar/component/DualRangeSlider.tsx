import React, { useEffect, useRef, useState } from "react";

interface DualRangeSliderProps {
  value: [number, number];
  onChange: (next: [number, number]) => void;
  min?: number;
  max?: number;
  ariaLabel?: string;
}

/**
 * Copernicus Browser-style dual-handle range slider ([min%, max%])
 * supporting smooth drag on either dot or click-to-snap on the track.
 */
export const DualRangeSlider: React.FC<DualRangeSliderProps> = ({
  value,
  onChange,
  min = 0,
  max = 100,
  ariaLabel = "Split position range",
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [draggingThumb, setDraggingThumb] = useState<0 | 1 | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const computePercent = (clientX: number): number => {
    const track = trackRef.current;
    if (!track) return valueRef.current[1];
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return valueRef.current[1];
    const ratio = (clientX - rect.left) / rect.width;
    const raw = min + ratio * (max - min);
    return Math.round(Math.max(min, Math.min(max, raw)));
  };

  useEffect(() => {
    if (draggingThumb === null) return;

    const handleMove = (clientX: number) => {
      const pct = computePercent(clientX);
      const [curMin, curMax] = valueRef.current;
      if (draggingThumb === 0) {
        onChange([Math.min(pct, curMax), curMax]);
      } else {
        onChange([curMin, Math.max(pct, curMin)]);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      e.preventDefault();
      handleMove(e.clientX);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) handleMove(e.touches[0].clientX);
    };
    const stop = () => setDraggingThumb(null);

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", stop);
    window.addEventListener("touchmove", onTouchMove);
    window.addEventListener("touchend", stop);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", stop);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", stop);
    };
  }, [draggingThumb, onChange, min, max]);

  const handleTrackPointerDown = (clientX: number) => {
    const pct = computePercent(clientX);
    const [curMin, curMax] = value;
    const distToMin = Math.abs(pct - curMin);
    const distToMax = Math.abs(pct - curMax);
    const thumbIdx: 0 | 1 =
      distToMin < distToMax
        ? 0
        : distToMax < distToMin
          ? 1
          : pct <= curMin
            ? 0
            : 1;

    if (thumbIdx === 0) {
      onChange([Math.min(pct, curMax), curMax]);
    } else {
      onChange([curMin, Math.max(pct, curMin)]);
    }
    setDraggingThumb(thumbIdx);
  };

  const span = Math.max(1, max - min);
  const leftPct = ((value[0] - min) / span) * 100;
  const rightPct = ((value[1] - min) / span) * 100;
  const widthPct = Math.max(0, rightPct - leftPct);

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      onMouseDown={(e) => handleTrackPointerDown(e.clientX)}
      onTouchStart={(e) => {
        if (e.touches[0]) handleTrackPointerDown(e.touches[0].clientX);
      }}
      className="relative flex h-5 flex-1 cursor-pointer items-center select-none"
    >
      {/* Background Rail */}
      <div className="h-1.5 w-full rounded-full bg-gray-200" />

      {/* Active Segment */}
      <div
        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        className={`absolute h-1.5 rounded-full bg-[#2c6671] ${
          draggingThumb === null ? "transition-all duration-150 ease-out" : ""
        }`}
      />

      {/* Min Thumb */}
      <button
        type="button"
        aria-label="Minimum split position"
        onMouseDown={(e) => {
          e.stopPropagation();
          setDraggingThumb(0);
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
          setDraggingThumb(0);
        }}
        style={{ left: `${leftPct}%` }}
        className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-[#2c6671] shadow-sm active:cursor-grabbing ${
          draggingThumb === 0 ? "z-20 scale-115 ring-2 ring-[#2c6671]/30" : "z-10 hover:scale-110"
        } ${draggingThumb === null ? "transition-all duration-150 ease-out" : ""}`}
      />

      {/* Max Thumb */}
      <button
        type="button"
        aria-label="Maximum split position"
        onMouseDown={(e) => {
          e.stopPropagation();
          setDraggingThumb(1);
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
          setDraggingThumb(1);
        }}
        style={{ left: `${rightPct}%` }}
        className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-[#2c6671] shadow-sm active:cursor-grabbing ${
          draggingThumb === 1 ? "z-20 scale-115 ring-2 ring-[#2c6671]/30" : "z-10 hover:scale-110"
        } ${draggingThumb === null ? "transition-all duration-150 ease-out" : ""}`}
      />
    </div>
  );
};
