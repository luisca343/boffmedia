import * as React from "react"
import { cn } from "../cn"

export interface ToggleProps {
  checked?: boolean
  onChange?: (checked: boolean) => void
  label?: React.ReactNode
  /** The switch's accessible name when there is no visible `label` — a row that
   *  already shows the thing's name beside the control, for instance.
   *
   *  Not optional in practice, only in the type: `role="switch"` with neither a
   *  label nor this is announced as an unnamed switch, which tells a screen
   *  reader user the state of something but never what. */
  "aria-label"?: string
  className?: string
}

export function Toggle({ checked, onChange, label, "aria-label": ariaName, className }: ToggleProps) {
  const on = !!checked
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label ? undefined : ariaName}
      onClick={() => onChange?.(!on)}
      className={cn("inline-flex min-h-6 items-center gap-3 cursor-pointer focus-ring", className)}
    >
      <span
        className={cn(
          "relative flex items-center w-10 h-5 p-[3px]",
          "cut-frame cut-frame-tag chamfer-4 [--cut-w:1px]",
          "before:transition-[background] before:duration-fast before:ease-std after:transition-[background] after:duration-fast after:ease-std",
          on
            ? "[--cut-line:var(--accent)] [--cut-fill:var(--accent-tint)]"
            : "[--cut-line:var(--line-2)] [--cut-fill:var(--bg)]",
        )}
      >
        <i
          className={cn(
            "block w-4 h-3.5 transition-[transform,background] duration-fast ease-std",
            "cut-tag chamfer-4",
            on ? "translate-x-[1.125rem] bg-accent" : "translate-x-0 bg-txt-muted",
          )}
        />
      </span>
      {label && (
        <span
          className={cn(
            "font-mono text-12 font-semibold leading-none uppercase tracking-caps",
            on ? "text-txt" : "text-txt-muted",
          )}
        >
          {label}
        </span>
      )}
    </button>
  )
}
