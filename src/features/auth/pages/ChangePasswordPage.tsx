import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import { useChangePasswordMutation, type ChangePasswordPayload } from "../api/changePassword";

type FieldName = keyof ChangePasswordPayload;
type FieldErrors = Partial<Record<FieldName, string>>;

const FIELDS: { name: FieldName; label: string; autoComplete: string }[] = [
  { name: "current_password", label: "Current Password", autoComplete: "current-password" },
  { name: "new_password", label: "New Password", autoComplete: "new-password" },
  { name: "confirm_password", label: "Confirm New Password", autoComplete: "new-password" },
];

const EMPTY: ChangePasswordPayload = {
  current_password: "",
  new_password: "",
  confirm_password: "",
};

const validate = (v: ChangePasswordPayload): FieldErrors => {
  const errors: FieldErrors = {};
  if (!v.current_password) errors.current_password = "Current password is required";
  if (!v.new_password) errors.new_password = "New password is required";
  else if (v.new_password.length < 6)
    errors.new_password = "Password must be at least 6 characters";
  else if (v.new_password === v.current_password)
    errors.new_password = "New password must be different from the current one";
  if (!v.confirm_password) errors.confirm_password = "Please confirm the new password";
  else if (v.confirm_password !== v.new_password)
    errors.confirm_password = "Passwords do not match";
  return errors;
};

const toText = (value: unknown): string | undefined => {
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string").join(" ") || undefined;
  return typeof value === "string" ? value : undefined;
};

/** Splits an API error body into per-field messages and a general message. */
const parseApiError = (err: any): { fields: FieldErrors; message?: string } => {
  const body = err?.response?.data;
  const fields: FieldErrors = {};
  for (const source of [body, body?.errors, body?.details, body?.data, body?.error]) {
    if (!source || typeof source !== "object") continue;
    for (const { name } of FIELDS) fields[name] ??= toText(source[name]);
  }
  const message =
    toText(body?.error) ??
    toText(body?.detail) ??
    toText(body?.message) ??
    toText(body?.non_field_errors);
  return { fields, message };
};

export const ChangePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { mutate, isPending } = useChangePasswordMutation();
  const [values, setValues] = useState<ChangePasswordPayload>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [visible, setVisible] = useState<Partial<Record<FieldName, boolean>>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    mutate(values, {
      onSuccess: () => {
        toast.success("Password changed successfully!");
        navigate("/data", { replace: true });
      },
      onError: (err) => {
        const { fields, message } = parseApiError(err);
        setErrors(fields);
        toast.error(
          message ??
            Object.values(fields).find(Boolean) ??
            "Failed to change password. Please try again.",
        );
      },
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#edf2f7] p-4 sm:p-8">
      <div className="mx-auto max-w-md">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1b5e65] shadow-sm transition-colors hover:text-[#154b51]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>

        <div className="rounded-xl bg-white p-6 shadow-md">
          <h1 className="mb-1 flex items-center gap-2 text-xl font-bold text-[#1b5e65]">
            <Lock className="h-5 w-5" /> Change Password
          </h1>
          <p className="mb-5 text-xs text-gray-500">
            Enter your current password, then choose a new one.
          </p>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {FIELDS.map(({ name, label, autoComplete }) => (
              <div key={name}>
                <label htmlFor={name} className="mb-1.5 block text-sm text-gray-700">
                  {label}
                </label>
                <div className="relative">
                  <input
                    id={name}
                    type={visible[name] ? "text" : "password"}
                    autoComplete={autoComplete}
                    value={values[name]}
                    disabled={isPending}
                    aria-invalid={!!errors[name]}
                    aria-describedby={errors[name] ? `${name}-error` : undefined}
                    onChange={(e) => {
                      const { value } = e.target;
                      setValues((prev) => ({ ...prev, [name]: value }));
                      setErrors((prev) => ({ ...prev, [name]: undefined }));
                    }}
                    className={`focus:border-primary focus:ring-primary w-full rounded-lg border bg-white py-2.5 pr-10 pl-4 text-sm text-gray-800 outline-none focus:ring-1 disabled:bg-gray-100 ${
                      errors[name] ? "border-red-400" : "border-gray-300"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setVisible((prev) => ({ ...prev, [name]: !prev[name] }))}
                    aria-label={`${visible[name] ? "Hide" : "Show"} ${label.toLowerCase()}`}
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-gray-600"
                  >
                    {visible[name] ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {errors[name] && (
                  <p id={`${name}-error`} className="mt-1 text-xs font-medium text-red-500">
                    {errors[name]}
                  </p>
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={isPending}
              className="bg-primary w-full cursor-pointer rounded-lg px-7 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-[#1f4e57] disabled:cursor-not-allowed disabled:opacity-75"
            >
              {isPending ? "Updating..." : "Change Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
