import { FiTrash2, FiPlus, FiChevronDown, FiChevronUp } from "react-icons/fi";
import React, { useState } from "react";
import { formatDateRange } from "../../assets/preview/Preview.js";
import { getSpectralProcessing } from "../../Shared/Product.ts";
import { useQuotationItemStore } from "../../mystore/features/useQuotationItemStore";
import { UNITS } from "../../Shared/Quotation.ts";
import { GeometricProcessing } from "../../Shared/Product.ts";
import { rowsWithSameSpecs } from "../../utils/Buildtechnicalspecification";
import StandardSwathCheckbox from "./StandardSwathCheckbox";
import { ProductNameInput } from "../inputBox/ProductNameInput";
import { PriceInput } from "../inputBox/PriceInput";
import { groupLimit } from "../../utils/productGroups";
import { AreaInput } from "../inputBox/AreaInput";
import { SpecInput } from "../inputBox/SpecInput";
import { TaskingDateInput } from "../inputBox/TaskingDateInput";
import { useImageStore } from "../../mystore/features/useImageStore";

interface FProps {
  label: string;
  children: string;
}

interface GroupedProductEntryProps {
  groupIndices: number[];
  groupNumber: string | number;
  fmt: (val: number) => string;
  cgst_pct?: string | number;
  sgst_pct?: string | number;
  igst_pct?: string | number;
  vat_pct?: string | number;
  discountEnabled?: boolean;
  discountPct?: string | number;
  minArchivalArea?: number;
}

const cls =
  "w-full rounded border border-light-300 bg-white px-2 py-1 text-[13px] focus:outline-none focus:ring-1 focus:ring-primary-400";

const Archivalortasking = [
  { label: "Archival", value: "archival" },
  { label: "Tasking", value: "tasking" },
];

const MIN_ARCHIVAL_AREA = 25;

export function buildGroupKey(item: any) {
  return [
    item.cloud_cover ?? "",
    item.angle ?? "",
    item.date ?? "",
    item.task_type ?? "",
    item.geometricprocessing ?? "",
    item.spectralbands ?? "",
  ].join("|");
}

function recalcItem(
  item: any,
  rates: Record<string, any>,
  discountPct: any = 0,
  discountEnabled: boolean = false,
) {
  const area = parseFloat(item.area) || 0;
  const price = parseFloat(item.price) || 0;
  const amount = area * price;
  const discAmt = discountEnabled ? (amount * parseFloat(discountPct || 0)) / 100 : 0;
  const baseAfterDisc = amount - discAmt;
  const cgst_amt = (baseAfterDisc * (parseFloat(rates.cgst_pct) || 0)) / 100;
  const sgst_amt = (baseAfterDisc * (parseFloat(rates.sgst_pct) || 0)) / 100;
  const igst_amt = (baseAfterDisc * (parseFloat(rates.igst_pct) || 0)) / 100;
  const vat_amt = (baseAfterDisc * (parseFloat(rates.vat_pct) || 0)) / 100;
  const total = baseAfterDisc + cgst_amt + sgst_amt + igst_amt + vat_amt;
  return { amount, discAmt, cgst_amt, sgst_amt, igst_amt, vat_amt, total };
}

const GroupedProductEntry: React.FC<GroupedProductEntryProps> = ({
  groupIndices,
  groupNumber,
  fmt,
  cgst_pct: propCgst,
  sgst_pct: propSgst,
  igst_pct: propIgst,
  vat_pct: propVat,
  discountEnabled = false,
  discountPct = 0,
  minArchivalArea = MIN_ARCHIVAL_AREA,
}) => {
  const quotationItems = useQuotationItemStore((s) => s.quotationItem);
  const addQuotationItem = useQuotationItemStore((s) => s.addQuotationItem);
  const updateQuotationItem = useQuotationItemStore((s) => s.updateQuotationItem);
  const removeQuotationItem = useQuotationItemStore((s) => s.removeQuotationItem);
  const removeProductImage = useImageStore((s) => s.removeProductImage);

  const removeRow = (index: number) => {
    const key = quotationItems[index]?.archiveKey;
    removeQuotationItem(index);
    // The picture and files of a deleted product must not go to the client
    if (key && !quotationItems.some((row, i) => i !== index && row.archiveKey === key)) {
      removeProductImage(key);
    }
  };
  const addTechSpec = useQuotationItemStore((s) => s.addTechSpec);
  const updateTechSpec = useQuotationItemStore((s) => s.updateTechSpec);
  const finishTechSpec = useQuotationItemStore((s) => s.finishTechSpec);
  const removeTechSpec = useQuotationItemStore((s) => s.removeTechSpec);

  const [openSpecs, setOpenSpecs] = useState<Record<number, boolean>>({});

  const toggleSpec = (idx: number) => setOpenSpecs((p) => ({ ...p, [idx]: !p[idx] }));

  const addtechRow = (row: number) => {
    rowsWithSameSpecs(quotationItems, groupIndices, row).forEach((idx) => {
      addTechSpec({ index: idx });
    });
  };

  const removetechRow = (row: number, specIndex: number) => {
    rowsWithSameSpecs(quotationItems, groupIndices, row).forEach((idx) => {
      removeTechSpec({
        index: idx,
        specIndex,
      });
    });
  };

  const updatetechRow = (row: number, specIndex: number, value: string) => {
    rowsWithSameSpecs(quotationItems, groupIndices, row).forEach((idx) => {
      updateTechSpec({
        index: idx,
        specIndex,
        value,
      });
    });
  };

  const finishtechRow = (row: number, specIndex: number) => {
    rowsWithSameSpecs(quotationItems, groupIndices, row).forEach((idx) => {
      finishTechSpec({ index: idx, specIndex });
    });
  };

  const rep = quotationItems[groupIndices[0]];
  if (!rep) return null;

  const cgst_pct = parseFloat(String(rep.cgst_pct ?? propCgst ?? 9));
  const sgst_pct = parseFloat(String(rep.sgst_pct ?? propSgst ?? 9));
  const igst_pct = parseFloat(String(rep.igst_pct ?? propIgst ?? 0));
  const vat_pct = parseFloat(String(rep.vat_pct ?? propVat ?? 0));
  const isVat = parseFloat(String(propVat ?? 0)) > 0;

  const isArchival = (rep.task_type || "archival").toLowerCase() === "archival";
  const isTasking = rep.task_type?.toLowerCase() === "tasking";
  const rawArea = parseFloat(rep.area || 0);
  const showMinWarn = isArchival && rawArea > 0 && rawArea < minArchivalArea;

  // The rows can be different images of the same product
  const rows = groupIndices.map((idx) => quotationItems[idx]).filter(Boolean);
  const cloudDisplay = groupLimit(rows, "cloud_cover");
  const angleDisplay = groupLimit(rows, "angle");
  // Two tasking rows can have two dates, so with more rows each one has its own box
  const hasDatePerRow = isTasking && rows.length > 1;
  const dateDisplay = [
    ...new Set(
      rows.map((row) =>
        isTasking ? String(row.date || "—").slice(0, 10) : formatDateRange(row.date),
      ),
    ),
  ].join(", ");

  const baseTotal = groupIndices.reduce(
    (sum, idx) => sum + (parseFloat(quotationItems[idx]?.amount) || 0),
    0,
  );
  const discTotal = discountEnabled ? (baseTotal * parseFloat(String(discountPct || 0))) / 100 : 0;
  const afterDisc = baseTotal - discTotal;
  const groupCgstAmt = (afterDisc * cgst_pct) / 100;
  const groupSgstAmt = (afterDisc * sgst_pct) / 100;
  const groupIgstAmt = (afterDisc * igst_pct) / 100;
  const groupVatAmt = (afterDisc * vat_pct) / 100;
  const groupTotal = afterDisc + groupCgstAmt + groupSgstAmt + groupIgstAmt + groupVatAmt;

  const ratesOf = (item: any) => ({
    cgst_pct: item.cgst_pct ?? cgst_pct,
    sgst_pct: item.sgst_pct ?? sgst_pct,
    igst_pct: item.igst_pct ?? igst_pct,
    vat_pct: item.vat_pct ?? vat_pct,
  });

  const dispatchRecalc = (idx: number, d: any) => {
    [
      ["amount", d.amount],
      ["cgst_amt", d.cgst_amt],
      ["sgst_amt", d.sgst_amt],
      ["igst_amt", d.igst_amt],
      ["vat_amt", d.vat_amt],
      ["total", d.total],
    ].forEach(([field, value]) =>
      updateQuotationItem({ index: idx, field: field as string, value }),
    );
  };

  const handleGSTChange = (field: string, val: any) => {
    groupIndices.forEach((idx) => {
      const item = quotationItems[idx];
      updateQuotationItem({ index: idx, field, value: val });
      dispatchRecalc(
        idx,
        recalcItem(
          { ...item, [field]: val },
          ratesOf({ ...item, [field]: val }),
          discountPct,
          discountEnabled,
        ),
      );
    });
  };

  const handleItemField = (idx: number, field: string, val: any) => {
    let finalVal = val;
    if (field === "area" && isArchival) {
      const num = parseFloat(val) || 0;
      finalVal = num > 0 ? Math.max(minArchivalArea, num) : num;
    }
    updateQuotationItem({ index: idx, field, value: finalVal });
    if (field === "area" || field === "price") {
      const item = quotationItems[idx];
      dispatchRecalc(
        idx,
        recalcItem(
          { ...item, [field]: finalVal },
          ratesOf(item),
          discountPct,
          discountEnabled,
        ),
      );
    }
  };

  const handleSharedField = (field: string, val: any) => {
    groupIndices.forEach((idx) => updateQuotationItem({ index: idx, field, value: val }));
  };

  const addItemToGroup = () => {
    addQuotationItem({
      item: "",
      unit: "Sqkm",
      area: isArchival ? minArchivalArea : 1,
      price: 0,
      amount: 0,
      cloud_cover: rep.cloud_cover,
      date: rep.date,
      angle: rep.angle,
      task_type: rep.task_type,
      cgst_pct,
      sgst_pct,
      igst_pct,
      vat_pct,
      cgst_amt: 0,
      sgst_amt: 0,
      igst_amt: 0,
      vat_amt: 0,
      total: 0,
      geometricprocessing: "",
      spectralbands: "",
    });
  };

  return (
    <div className="border-light-300 overflow-hidden rounded-lg border text-[13px] shadow-sm">
      <div className="flex items-center justify-between bg-[#2c6671] px-3.5 py-2 text-white shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-bold text-white tracking-wide">
            Group {groupNumber}
            <span className="ml-1.5 text-[11px] font-medium text-teal-100/90">
              ({groupIndices.length} item{groupIndices.length !== 1 ? "s" : ""})
            </span>
          </span>
          {cloudDisplay && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              ☁ Cloud {cloudDisplay}
            </span>
          )}
          {angleDisplay && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              ⊿ Angle {angleDisplay}
            </span>
          )}
          {showMinWarn && (
            <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-400/30 px-2 py-0.5 text-[11px] font-bold text-amber-100">
              ⚠ Min {minArchivalArea} sqkm
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={addItemToGroup}
          className="flex items-center gap-1 rounded border border-white/20 bg-white/15 px-2.5 py-1 text-xs font-bold text-white shadow-xs transition-colors hover:bg-white/25 cursor-pointer"
        >
          <FiPlus className="h-3 w-3 stroke-[2.5]" /> Add Item
        </button>
      </div>

      <div className="space-y-2 bg-white px-2.5 py-2">
        <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-teal-100 bg-teal-50/40 p-2.5 sm:grid-cols-4">
          <div className="flex flex-col gap-0.5">
            <label className="text-[11px] leading-none font-bold tracking-widest text-[#2c6671] uppercase">
              Task Type
            </label>
            <div className="flex gap-3 pt-0.5">
              {Archivalortasking.map((t) => (
                <label key={t.value} className="flex cursor-pointer items-center gap-1 text-xs font-medium text-gray-800">
                  <input
                    type="radio"
                    name={`task_type_group_${groupNumber}`}
                    value={t.value}
                    checked={(rep.task_type || "archival").toLowerCase() === t.value}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleSharedField("task_type", e.target.value)
                    }
                    className="accent-[#2c6671] h-3 w-3"
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <label className="text-[11px] leading-none font-bold tracking-widest text-[#2c6671] uppercase">
              Cloud Cover
            </label>
            <span className="flex items-center gap-1 py-0.5 text-[13px] font-semibold text-gray-800">
              <span className="text-blue-600">☁</span>
              {cloudDisplay || "—"}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <label className="text-[11px] leading-none font-bold tracking-widest text-[#2c6671] uppercase">
              Incidence Angle
            </label>
            <span className="flex items-center gap-1 py-0.5 text-[13px] font-semibold text-gray-800">
              <span className="text-purple-600">⊿</span>
              {angleDisplay || "—"}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <label className="text-[11px] leading-none font-bold tracking-widest text-[#2c6671] uppercase">
              {isTasking ? "Tasking Date" : "Acq. Date"}
            </label>
            {isTasking && !hasDatePerRow ? (
              <TaskingDateInput
                className={cls}
                value={rep.date || ""}
                onChange={(date) => handleItemField(groupIndices[0], "date", date)}
              />
            ) : (
              <span className="py-0.5 text-[13px] font-semibold text-gray-800">
                {dateDisplay || "—"}
              </span>
            )}
          </div>
        </div>

        <div className="border-light-200 overflow-hidden rounded border">
          <div className="hidden gap-1 border-b border-gray-200 bg-gray-100/90 px-2.5 py-1.5 sm:grid sm:grid-cols-12">
            <span className="col-span-4 text-[11px] font-bold tracking-widest text-gray-700 uppercase">
              # Item Description
            </span>
            <span className="col-span-1 text-[11px] font-bold tracking-widest text-gray-700 uppercase">
              Unit
            </span>
            <span className="col-span-2 text-[11px] font-bold tracking-widest text-gray-700 uppercase">
              Area {isArchival ? `(min ${minArchivalArea})` : "(Sqkm)"}
            </span>
            <span className="col-span-2 text-[11px] font-bold tracking-widest text-gray-700 uppercase">
              Price/Sqkm (₹)
            </span>
            <span className="col-span-2 text-[11px] font-bold tracking-widest text-gray-700 uppercase">
              Amount (₹)
            </span>
            <span className="col-span-1 text-right text-[11px] font-bold tracking-widest text-gray-700 uppercase">
              Del
            </span>
          </div>

          {groupIndices.map((idx, rowNum) => {
            const item = quotationItems[idx];
            if (!item) return null;

            const spectralOpts = getSpectralProcessing(item.item);
            const hasGeo = GeometricProcessing && GeometricProcessing.length > 0;
            const itemArea = parseFloat(item.area || 0);
            const areaWarn = isArchival && itemArea > 0 && itemArea < minArchivalArea;
            const techSpecs = item.techSpecs || [];
            const isSpecOpen = !!openSpecs[idx];

            return (
              <div
                key={idx}
                className={`border-light-100 border-b last:border-b-0 ${rowNum % 2 === 0 ? "bg-white" : "bg-light-50/60"}`}
              >
                <div className="grid grid-cols-2 items-center gap-1.5 px-2.5 py-2 sm:grid-cols-12 sm:gap-1">
                  <div className="col-span-2 flex items-center gap-1.5 sm:col-span-4">
                    <span className="bg-primary-600 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white">
                      {rowNum + 1}
                    </span>
                    <ProductNameInput
                      className={cls}
                      value={item.item || ""}
                      onChange={(name) => handleItemField(idx, "item", name)}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-primary-400 mb-0.5 block text-[11px] font-bold tracking-widest uppercase sm:hidden">
                      Unit
                    </label>
                    <select
                      className={cls}
                      value={item.unit || "Sqkm"}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        handleItemField(idx, "unit", e.target.value)
                      }
                    >
                      {UNITS.map((u: string) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-1 space-y-1 sm:col-span-2">
                    <label className="text-primary-400 block text-[11px] font-bold tracking-widest uppercase sm:hidden">
                      Area {isArchival ? `(min ${minArchivalArea})` : "(Sqkm)"}
                    </label>
                    <AreaInput
                      value={itemArea}
                      min={isArchival ? minArchivalArea : 0}
                      className={cls}
                      onChange={(val) => handleItemField(idx, "area", val)}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-primary-400 mb-0.5 block text-[11px] font-bold tracking-widest uppercase sm:hidden">
                      Price / Sqkm (₹)
                    </label>
                    <PriceInput
                      className={cls}
                      value={item.price}
                      onChange={(price) => handleItemField(idx, "price", price)}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-primary-400 mb-0.5 block text-[11px] font-bold tracking-widest uppercase sm:hidden">
                      Amount (₹)
                    </label>
                    <span className="bg-light-100 border-light-200 text-primary-800 block rounded border px-2 py-1 text-right text-[13px] font-semibold tabular-nums">
                      ₹{" "}
                      {fmt(
                        areaWarn
                          ? minArchivalArea * (parseFloat(item.price) || 0)
                          : item.amount || 0,
                      )}
                    </span>
                  </div>

                  <div className="col-span-1 flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="bg-light-100 border-light-200 flex items-center justify-center rounded border p-1.5 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-500"
                      title="Remove item"
                    >
                      <FiTrash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {(hasGeo || spectralOpts) && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-2">
                    {hasDatePerRow && (
                      <div className="flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50/80 px-2 py-1">
                        <label className="text-[11px] font-bold tracking-widest whitespace-nowrap text-amber-700 uppercase">
                          Date
                        </label>
                        <TaskingDateInput
                          className="border-light-300 w-32 rounded border bg-white px-1.5 py-0.5 text-[13px] font-medium text-gray-800 focus:ring-1 focus:ring-amber-400 focus:outline-none"
                          value={item.date || ""}
                          onChange={(date) => handleItemField(idx, "date", date)}
                        />
                      </div>
                    )}

                    {hasGeo && (
                      <div className="flex items-center gap-1.5 rounded border border-blue-200 bg-blue-50/80 px-2 py-1">
                        <label className="text-[11px] font-bold tracking-widest whitespace-nowrap text-blue-700 uppercase">
                          Geo.
                        </label>
                        <select
                          className="border-light-300 w-32 rounded border bg-white px-1.5 py-0.5 text-[13px] font-medium text-gray-800 focus:ring-1 focus:ring-blue-400 focus:outline-none"
                          value={item.geometricprocessing || ""}
                          onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                            handleItemField(idx, "geometricprocessing", e.target.value)
                          }
                        >
                          <option value="" disabled>
                            Select
                          </option>
                          {GeometricProcessing.map((gp: any, i: number) => (
                            <option key={i} value={gp.Value}>
                              {gp.Label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {spectralOpts && (
                      <div className="flex items-center gap-1.5 rounded border border-violet-200 bg-violet-50/80 px-2 py-1">
                        <label className="text-[11px] font-bold tracking-widest whitespace-nowrap text-violet-700 uppercase">
                          Spectral
                        </label>
                        <select
                          className="border-light-300 w-32 rounded border bg-white px-1.5 py-0.5 text-[13px] font-medium text-gray-800 focus:ring-1 focus:ring-violet-400 focus:outline-none"
                          value={item.spectralbands || ""}
                          onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                            handleItemField(idx, "spectralbands", e.target.value)
                          }
                        >
                          <option value="" disabled>
                            Select
                          </option>
                          {spectralOpts.values.map((sp: any) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="bg-light-200 mx-0.5 h-5 w-px" />

                    {(isVat
                      ? [{ key: "vat_pct", label: "VAT", val: vat_pct }]
                      : [
                          { key: "cgst_pct", label: "CGST", val: cgst_pct },
                          { key: "sgst_pct", label: "SGST", val: sgst_pct },
                          { key: "igst_pct", label: "IGST", val: igst_pct },
                        ]
                    ).map(({ key, label, val }) => (
                      <div
                        key={key}
                        className="border-teal-200 bg-teal-50/70 flex items-center gap-1 rounded border px-2 py-1"
                      >
                        <label className="text-[11px] font-bold tracking-widest whitespace-nowrap text-[#2c6671] uppercase">
                          {label}%
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="border-light-300 focus:ring-primary-400 w-10 rounded border bg-white px-1 py-0.5 text-center text-[13px] font-semibold text-gray-800 focus:ring-1 focus:outline-none"
                          value={val}
                          placeholder="0"
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            handleGSTChange(key, e.target.value)
                          }
                        />
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => toggleSpec(idx)}
                      className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-bold tracking-widest uppercase transition-colors cursor-pointer ${
                        isSpecOpen
                          ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                          : "border-gray-300 bg-gray-50 text-gray-700 hover:border-emerald-300 hover:text-emerald-700"
                      }`}
                    >
                      {isSpecOpen ? (
                        <FiChevronUp className="h-3 w-3" />
                      ) : (
                        <FiChevronDown className="h-3 w-3" />
                      )}
                      Tech Spec
                      {techSpecs.length > 0 && (
                        <span className="ml-1 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[11px] leading-none font-bold text-white">
                          {techSpecs.length}
                        </span>
                      )}
                    </button>
                    <div className="bg-light-200 mx-0.5 h-5 w-px" />
                  </div>
                )}

                {isSpecOpen && (
                  <div className="m-2 space-y-2">
                    <div className="m-3 flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-widest text-gray-700 uppercase">
                        Technical Specifications
                      </span>

                      <button
                        type="button"
                        onClick={() => addtechRow(idx)}
                        className="flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-[#2c6671] hover:bg-teal-100 cursor-pointer"
                      >
                        <FiPlus className="h-2.5 w-2.5" /> Add Row
                      </button>
                    </div>

                    {techSpecs.length === 0 ? (
                      <div className="text-gray-500 rounded border border-dashed border-gray-300 p-2 text-xs">
                        No specs yet — click Add Row
                      </div>
                    ) : (
                      techSpecs.map((row: string, i: number) => (
                        <div key={i} className="grid grid-cols-[1fr_24px] items-center gap-2">
                          <div className="flex items-center gap-2">
                            <SpecInput
                              className={cls}
                              value={row}
                              onChange={(value) => updatetechRow(idx, i, value)}
                              onFinish={() => finishtechRow(idx, i)}
                            />
                            <StandardSwathCheckbox
                              itemName={item.item}
                              spec={row}
                              onChange={(spec) => updatetechRow(idx, i, spec)}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => removetechRow(idx, i)}
                            className="text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            <FiTrash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border border-teal-200/80 bg-teal-50/60 px-3 py-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-xs text-gray-600">
              Base: <strong className="font-bold text-gray-900 tabular-nums">₹ {fmt(baseTotal)}</strong>
            </span>
            {discountEnabled && parseFloat(String(discountPct)) > 0 && (
              <span className="text-xs text-amber-700 font-medium">
                Discount ({discountPct}%):{" "}
                <strong className="font-bold tabular-nums">− ₹ {fmt(discTotal)}</strong>
              </span>
            )}
            {cgst_pct > 0 && (
              <span className="text-xs text-gray-600">
                CGST ({cgst_pct}%):{" "}
                <strong className="font-bold text-gray-900 tabular-nums">₹ {fmt(groupCgstAmt)}</strong>
              </span>
            )}
            {sgst_pct > 0 && (
              <span className="text-xs text-gray-600">
                SGST ({sgst_pct}%):{" "}
                <strong className="font-bold text-gray-900 tabular-nums">₹ {fmt(groupSgstAmt)}</strong>
              </span>
            )}
            {igst_pct > 0 && (
              <span className="text-xs text-gray-600">
                IGST ({igst_pct}%):{" "}
                <strong className="font-bold text-gray-900 tabular-nums">₹ {fmt(groupIgstAmt)}</strong>
              </span>
            )}
            {vat_pct > 0 && (
              <span className="text-xs text-gray-600">
                VAT ({vat_pct}%):{" "}
                <strong className="font-bold text-gray-900 tabular-nums">₹ {fmt(groupVatAmt)}</strong>
              </span>
            )}
            <span className="ml-auto text-sm font-black text-[#2c6671] tabular-nums">
              Group Total: ₹ {fmt(groupTotal)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GroupedProductEntry;
