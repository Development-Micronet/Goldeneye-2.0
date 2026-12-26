import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, LogOut, X } from "lucide-react";
import { useMyPlan } from "../../features/manage/hooks/usePlans";
import { useAuthStore } from "../../store/useAuthStore";

/**
 * Verifies the organization's active plan via `/api/plans/my-plan/` and displays
 * a popup when the plan is expired, inactive, or no longer assigned (404).
 */
export const PlanExpiredModal: React.FC = () => {
  const navigate = useNavigate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const [dismissed, setDismissed] = useState(false);

  const isSuperAdmin = user?.roleName?.toLowerCase() === "superadmin";

  const {
    data: plan,
    isLoading,
    isFetching,
    isFetched,
    isError,
    error,
  } = useMyPlan({
    enabled: Boolean(accessToken) && !isSuperAdmin,
  });

  if (isSuperAdmin || !accessToken || dismissed) {
    return null;
  }

  // Wait until the plan verification request finishes before showing the popup
  if (isLoading || isFetching || !isFetched) {
    return null;
  }

  const errWithStatus = error as (Error & { status?: number }) | null;
  const isNoActivePlanError =
    plan === null ||
    (isError &&
      (errWithStatus?.status === 404 ||
        /no active plan|expired|not active/i.test(errWithStatus?.message || "")));

  const isPlanInactiveOrExpired =
    Boolean(plan) &&
    (plan.is_active === false ||
      plan.is_currently_valid === false ||
      (plan.end_date ? new Date(plan.end_date).getTime() < Date.now() : false));

  if (!isNoActivePlanError && !isPlanInactiveOrExpired) {
    return null;
  }

  const handleLogout = () => {
    clearAuth();
    navigate("/login", { replace: true });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-expired-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Close"
          className="absolute top-4 right-4 cursor-pointer rounded-md p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <AlertTriangle className="h-6 w-6" />
          </div>

          <h2 id="plan-expired-title" className="text-lg font-semibold text-gray-900">
            Your Plan Is No Longer Active
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            {isNoActivePlanError
              ? errWithStatus?.message || "No active plan is assigned to your organization."
              : `Your plan${plan?.plan_name ? ` (${plan.plan_name})` : ""} has expired and is no longer active.`}
          </p>

          {plan?.end_date && (
            <p className="mt-1 text-xs text-gray-500">
              Expired on: {new Date(plan.end_date).toLocaleDateString()}
            </p>
          )}

          <p className="mt-3 text-xs text-gray-500">
            Please contact your administrator to renew or assign an active plan.
          </p>

          <div className="mt-6 flex w-full gap-3">
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="flex-1 cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="bg-primary flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
