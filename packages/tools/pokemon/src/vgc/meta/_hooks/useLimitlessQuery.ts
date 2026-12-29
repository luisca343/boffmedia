"use client";

import { useEffect, useState } from "react";

/** Hide the previous selection immediately, including the render before effect cleanup. */
export function useLimitlessQuery<T>(
  load: (() => Promise<{ data?: T | null; success?: boolean }>) | null,
  message: string,
) {
  const [result, setResult] = useState<{ load: typeof load; value: T | null; error: string | null }>();
  useEffect(() => {
    if (!load) return;
    let current = true;
    load().then((response) => {
      if (!current) return;
      if (response.success === false) throw new Error(message);
      setResult({ load, value: response.data ?? null, error: null });
    }).catch(() => {
      if (current) setResult({ load, value: null, error: message });
    });
    return () => { current = false; };
  }, [load, message]);
  const selected = result?.load === load ? result : undefined;
  return { value: selected?.value ?? null, loading: !!load && !selected, error: selected?.error ?? null };
}
