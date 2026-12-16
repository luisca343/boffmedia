"use client";
import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";

export const LONG_PRESS_MS = 450;
export const LONG_PRESS_SLOP = 10;

/**
 * The timing and cancel rules of a long-press, free of React: fires once after `ms` unless the finger
 * moves more than `slop` px or the press ends first. After it fired, `consumeClick()` answers true once so
 * the click the release produces can be ignored.
 */
export function createLongPress(onFire: () => void, { ms = LONG_PRESS_MS, slop = LONG_PRESS_SLOP } = {}) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let origin: { x: number; y: number } | null = null;
  let fired = false;

  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    origin = null;
  };

  return {
    start(x: number, y: number) {
      cancel();
      fired = false;
      origin = { x, y };
      timer = setTimeout(() => {
        timer = null;
        origin = null;
        fired = true;
        onFire();
      }, ms);
    },
    move(x: number, y: number) {
      if (!origin) return;
      if (Math.hypot(x - origin.x, y - origin.y) > slop) cancel();
    },
    cancel,
    consumeClick() {
      const was = fired;
      fired = false;
      return was;
    },
  };
}

/**
 * Touch only: a mouse keeps its hover tools. Spread `handlers` on the element; call `consumeClick()` at the top of its
 * click handler. The browser's own long-press menu is suppressed for touch.
 */
export function useLongPress(onFire: () => void) {
  const latest = useRef(onFire);
  latest.current = onFire;
  const lp = useMemo(() => createLongPress(() => latest.current()), []);
  const touched = useRef(false);
  useEffect(() => lp.cancel, [lp]);

  const handlers = {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType !== "touch") return;
      touched.current = true;
      lp.start(e.clientX, e.clientY);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (e.pointerType === "touch") lp.move(e.clientX, e.clientY);
    },
    onPointerUp: lp.cancel,
    onPointerCancel: lp.cancel,
    onContextMenu: (e: { preventDefault: () => void }) => {
      if (touched.current) e.preventDefault();
    },
  };
  return { handlers, consumeClick: lp.consumeClick };
}
