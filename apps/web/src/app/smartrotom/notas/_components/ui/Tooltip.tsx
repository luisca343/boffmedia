"use client";

import { cloneElement, isValidElement, useEffect, useId, useState, type ReactElement, type ReactNode } from "react";

// Opens on hover and on keyboard focus; Esc closes. The label is role=tooltip and the
// trigger (the child element) points at it with aria-describedby while it is shown.
export function Tooltip({
  label,
  children,
  side = "bottom",
}: {
  label: string;
  children: ReactNode;
  side?: "bottom" | "top";
}) {
  const [show, setShow] = useState(false);
  const id = useId();

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShow(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [show]);

  const trigger =
    isValidElement(children) && show
      ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, { "aria-describedby": id })
      : children;

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {trigger}
      {show && (
        <span
          id={id}
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 z-[300] -translate-x-1/2 whitespace-nowrap rounded-[7px] border border-nt-border-2 bg-nt-elevated px-[0.5625rem] py-1 text-[0.71875rem] text-nt-fg shadow-[0_18px_50px_-12px_rgba(0,0,0,.7)] ${
            side === "bottom" ? "top-[115%]" : "bottom-[115%]"
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
