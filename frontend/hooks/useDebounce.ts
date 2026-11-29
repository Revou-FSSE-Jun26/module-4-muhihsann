"use client";

import { useEffect, useState } from "react";

/** Returns `value` once it has stopped changing for `delayMs` (FE-11: search uses 300 ms). */
export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
