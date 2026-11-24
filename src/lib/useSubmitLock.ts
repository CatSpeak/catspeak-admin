import { useCallback, useRef } from "react";

/**
 * Synchronous double-submit prevention hook backed by a ref so rapid clicks
 * cannot submit duplicate destructive/financial admin mutations before state flips.
 */
export function useSubmitLock() {
  const inFlightRef = useRef(false);

  const runLocked = useCallback(async <T>(task: () => Promise<T> | T): Promise<T | undefined> => {
    if (inFlightRef.current) return undefined;
    inFlightRef.current = true;
    try {
      return await task();
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  return { inFlightRef, runLocked };
}
