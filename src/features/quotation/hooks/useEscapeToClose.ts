import { useCallback, useEffect, useRef, type SyntheticEvent } from "react";

/**
 * Calls onClose when Esc is pressed while isOpen.
 *
 * Key presses inside an iframe never reach the parent page, so pass the returned
 * handler to the preview iframe's onLoad to make Esc work after clicking in it.
 */
export const useEscapeToClose = (isOpen: boolean, onClose: () => void) => {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleKeyDown]);

  return useCallback(
    (e: SyntheticEvent<HTMLIFrameElement>) => {
      e.currentTarget.contentDocument?.addEventListener("keydown", handleKeyDown);
    },
    [handleKeyDown],
  );
};
