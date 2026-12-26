import { useAuthStore } from "../../../store/useAuthStore";

export const getQuotationPermissions = (roleName?: string | null) => {
  const role = roleName?.toLowerCase().trim() ?? "";
  const isManager = role === "superadmin" || role === "admin";

  return {
    canVerify: isManager,
    canDelete: isManager,
    canAddTech: isManager,
    /** Once verified, only superadmin and admin may edit; the user role is locked out. */
    canEdit: (verified?: boolean) => isManager || !verified,
  };
};

export const useQuotationPermissions = () =>
  getQuotationPermissions(useAuthStore((state) => state.user?.roleName));
