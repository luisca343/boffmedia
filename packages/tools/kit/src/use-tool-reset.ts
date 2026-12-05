"use client";

/**
 * Tool state with a reset back to its defaults and a dirty flag. The reset is
 * destructive; the UI confirms it through `ToolActions`' armed row, not here.
 */

import { useCallback, useRef, useState } from "react";

import { isShallowDirty } from "./reset";

export interface ToolReset<T extends object> {
  value: T;
  /** Merge a patch, or replace with a function of the previous state. */
  setValue(next: Partial<T> | ((prev: T) => T)): void;
  reset(): void;
  dirty: boolean;
}

/**
 * `defaults` is captured on the first render. Passing a fresh object literal on
 * each render is fine; the reset target does not follow later identity changes.
 */
export function useToolReset<T extends object>(defaults: T): ToolReset<T> {
  const defaultsRef = useRef(defaults);
  const [value, setRaw] = useState<T>(defaults);

  const setValue = useCallback((next: Partial<T> | ((prev: T) => T)) => {
    setRaw((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
  }, []);

  const reset = useCallback(() => setRaw(defaultsRef.current), []);

  return { value, setValue, reset, dirty: isShallowDirty(value, defaultsRef.current) };
}
