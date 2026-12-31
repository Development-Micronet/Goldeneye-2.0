import React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";

import { isCheckbox } from "../api/OrderOptions.service";
import type { Production } from "../../../hooks/useProduction";

interface ProductionFieldsProps {
  production: Production;
  idPrefix: string;
  labelStyle: string;
  fieldStyle: string;
}

/** The inputs the API asks for, in the Production step of the Archive and Tasking forms. */
export const ProductionFields: React.FC<ProductionFieldsProps> = ({
  production,
  idPrefix,
  labelStyle,
  fieldStyle,
}) => {
  const { hasOptions, isReady, error, retry, inputs, pick } = production;

  if (!hasOptions) {
    return <p className="text-gray-600">This satellite has no production options.</p>;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start justify-between gap-3 rounded-md bg-red-50 px-2.5 py-2 text-red-700"
      >
        <span className="flex items-start gap-1.5">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          {error.message}
        </span>
        <button type="button" onClick={retry} className="cursor-pointer font-semibold underline">
          Retry
        </button>
      </div>
    );
  }

  if (!isReady) {
    return (
      <p role="status" className="flex items-center gap-2 text-gray-600">
        <Loader2 size={14} className="text-primary animate-spin" />
        Loading options...
      </p>
    );
  }

  return (
    <>
      {inputs.filter(isCheckbox).map((input) => (
        <label key={input.key} className="flex items-center gap-2 text-gray-900">
          <input
            type="checkbox"
            checked={input.value === "true"}
            onChange={(event) => pick(input.key, String(event.target.checked))}
            className="accent-primary"
          />
          {input.label}
        </label>
      ))}

      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
        {inputs
          .filter((input) => !isCheckbox(input))
          .map((input) => (
            <div key={input.key}>
              <label className={labelStyle} htmlFor={`${idPrefix}-${input.key}`}>
                {input.label} {input.required && <span className="text-red-600">*</span>}
              </label>
              <select
                id={`${idPrefix}-${input.key}`}
                value={input.value}
                onChange={(event) => pick(input.key, event.target.value)}
                className={fieldStyle}
              >
                {!input.required && <option value="" />}
                {input.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
      </div>
    </>
  );
};
