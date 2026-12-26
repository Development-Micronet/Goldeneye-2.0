import { useEffect, useState } from "react";
import { useAuthStore } from "../../../store/useAuthStore";

type Draft = Record<string, any>;

// Kept in memory, not in browser storage: a draft can hold uploaded files.
const drafts = new Map<string, Draft>();

export const getDraft = (key: string) => drafts.get(key);
export const saveDraft = (key: string, draft: Draft) => void drafts.set(key, draft);
export const clearDraft = (key: string) => void drafts.delete(key);

/** One draft per user, so the next person to log in does not see it. */
export const useDraftKey = (form: string) =>
  `${useAuthStore((state) => state.user?.user) ?? ""}|${form}`;

/** useState that still has its value after the user visited another page. */
export function useDraftState<T>(key: string, field: string, initial: T) {
  const state = useState<T>(() => {
    const draft = getDraft(key);
    return draft && field in draft ? draft[field] : initial;
  });
  const [value] = state;

  useEffect(() => saveDraft(key, { ...getDraft(key), [field]: value }), [key, field, value]);

  return state;
}
