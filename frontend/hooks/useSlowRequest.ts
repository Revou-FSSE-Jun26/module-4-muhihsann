"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Flags a request that is taking longer than `afterMs`, so a form can explain the wait.
 * The API runs on Render's free plan, which sleeps after 15 idle minutes; the first request
 * after that can take up to a minute (docs/deployment-notes.md).
 *
 * Usage: `const { slow, track } = useSlowRequest(); await track(apiClient(...));`
 */
export function useSlowRequest(afterMs = 5000) {
  const [slow, setSlow] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const track = useCallback(
    async <T>(work: Promise<T>): Promise<T> => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setSlow(true), afterMs);
      try {
        return await work;
      } finally {
        clearTimeout(timer.current);
        setSlow(false);
      }
    },
    [afterMs],
  );

  return { slow, track };
}
