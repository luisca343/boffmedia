"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LayoutMode = "m-wide" | "m-narrow" | "m-compact" | "m-phone";

/** Breakpoints from the Rotulador prototype (design logic1.js `dims()`). 854x480 is the in-game window. */
export function modeFor(w: number, h: number): LayoutMode {
  if (w < 640) return "m-phone";
  if (w < 980 || h < 560) return "m-compact";
  if (w < 1260) return "m-narrow";
  return "m-wide";
}

/**
 * Observes the `.nt-app` root (not the window: SmartRotom lives in a sized frame) and
 * returns its layout mode. Attach `rootRef` to the root and put `mode` in its className.
 * The mode flips only when it changes, so resizing inside one mode does not re-render.
 */
export function useLayoutMode(): {
  mode: LayoutMode;
  rootRef: (el: HTMLElement | null) => void;
  size: { w: number; h: number };
} {
  const [mode, setMode] = useState<LayoutMode>("m-wide");
  const [size, setSize] = useState({ w: 1440, h: 900 });
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  const rootRef = useCallback((el: HTMLElement | null) => setRoot(el), []);

  useEffect(() => {
    if (!root) return;
    const measure = () => {
      const w = root.clientWidth || window.innerWidth;
      const h = root.clientHeight || window.innerHeight;
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
      setMode(modeFor(w, h));
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      observer.current = new ResizeObserver(measure);
      observer.current.observe(root);
    }
    window.addEventListener("resize", measure);
    return () => {
      observer.current?.disconnect();
      observer.current = null;
      window.removeEventListener("resize", measure);
    };
  }, [root]);

  return { mode, rootRef, size };
}
