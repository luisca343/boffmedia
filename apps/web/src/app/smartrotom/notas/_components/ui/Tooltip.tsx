"use client";

import { cloneElement, isValidElement, useEffect, useId, useState, type ReactElement, type ReactNode } from "react";

// Opens on hover and on keyboard focus; Esc closes. The label is role=tooltip and the
// trigger (the child element) points at it with aria-describedby while it is shown.
// Ink on paper (the toast / bubble pairing), so it reads in both themes.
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
          className={`pointer-events-none absolute left-1/2 z-[300] -translate-x-1/2 whitespace-nowrap rounded-[7px] bg-nt-ink px-2 py-1 text-xs font-semibold text-nt-paper shadow-[var(--nt-shadow)] ${
            side === "bottom" ? "top-[115%]" : "bottom-[115%]"
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
