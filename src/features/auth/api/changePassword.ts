import { useMutation } from "@tanstack/react-query";
import { apiClient } from "../../../api/apiClient";

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

// apiClient attaches the Authorization Bearer token.
const changePassword = async (payload: ChangePasswordPayload): Promise<any> => {
  const { data } = await apiClient.post("auth/change-password/", payload);
  return data;
};

export const useChangePasswordMutation = () =>
  useMutation<any, any, ChangePasswordPayload>({ mutationFn: changePassword });
