import * as React from "react"
import { cn } from "../cn"
import { CAPTION, CAPTION_11 } from "./caption"

export interface SegOption {
  value: string
  label: React.ReactNode
  /** Optional count shown in a small chip after the label. */
  count?: number
  /** Not selectable: a disabled button, dimmed, skipped by Tab, never calls `onChange`. */
  disabled?: boolean
  /** Tooltip text (not the accessible name; the label stays that). */
  title?: string
}

export type SegSize = "sm" | "md"

export interface SegProps {
  options: SegOption[]
  value: string
  onChange: (value: string) => void
  size?: SegSize
  /** `quiet` marks the choice with a raised fill instead of the accent, for a
   *  filter or a setting on a screen whose accent belongs to one action. */
  voice?: "signal" | "quiet"
  "aria-label"?: string
  className?: string
}

/** Heights ride the control scale (32 / 40); padding is horizontal only. */
const SIZE: Record<SegSize, string> = {
  sm: "h-control-sm px-3 text-11",
  md: "h-control-md px-4 text-12",
}

export function Seg({ options, value, onChange, size = "sm", voice = "signal", "aria-label": ariaLabel, className }: SegProps) {
  return (
    <div role="group" aria-label={ariaLabel} className={cn("inline-flex max-w-full overflow-x-auto border border-solid border-line-2 bg-panel", className)}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            disabled={o.disabled}
            title={o.title}
            onClick={o.disabled ? undefined : () => onChange(o.value)}
            className={cn(
              CAPTION_11,
              SIZE[size] || SIZE.sm,
              "inline-flex flex-none items-center justify-center gap-1.5 whitespace-nowrap",
              "border-r border-solid border-line last:border-r-0 transition-[background,color] duration-fast ease-std",
              // Inset, not an offset outline: options sit flush and the strip may scroll,
              // which would clip a ring drawn outside the button.
              "focus-inset",
              o.disabled && "cursor-not-allowed opacity-disabled",
              voice === "quiet" && "font-body text-13 font-medium normal-case tracking-normal",
              !on
                ? "text-txt-muted"
                : voice === "quiet"
                  ? "bg-line-2 text-txt"
                  : "bg-accent text-accent-ink [--focus-line:var(--naranja-ink)]",
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <>
                {" "}
                <span
                  className={cn(
                    CAPTION,
                    "tabular-nums px-[0.3125rem] py-0.5",
                    on ? "bg-[color-mix(in_srgb,currentColor_18%,transparent)]" : "bg-panel-2 text-txt-dim",
                  )}
                >
                  {o.count}
                </span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}
