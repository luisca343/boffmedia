import * as React from "react";
import { cn } from "@/lib/utils";

export interface SegOption {
  id: string;
  label: React.ReactNode;
}

type Size = "sm" | "md" | "lg";

/** Outer height matches Button (32 / 40 / 48); the inner buttons fill the track minus its padding. */
const TRACK: Record<Size, string> = { sm: "h-8", md: "h-10", lg: "h-12" };
const ITEM: Record<Size, string> = {
  sm: "px-2.5 text-[0.75rem]",
  md: "px-3 text-[0.8125rem]",
  lg: "px-4 text-[0.875rem]",
};

/**
 * A single-choice toggle group. There are no tab panels behind it, so it is a plain
 * group of pressed/unpressed buttons rather than a tablist.
 */
export function Seg({ options, value, onChange, size = "md", disabled = false, "aria-label": ariaLabel, className }: {
  options: SegOption[];
  value: string;
  onChange: (id: string) => void;
  size?: Size;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-stretch rounded-[10px] border border-sb-border bg-sb-surface-2 p-[3px]",
        TRACK[size],
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(o.id)}
            className={cn(
              "inline-flex items-center whitespace-nowrap rounded-[7px] font-medium transition-colors",
              ITEM[size],
              on ? "bg-sb-surface text-sb-fg shadow-sb-1" : "text-sb-fg-muted hover:text-sb-fg",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
