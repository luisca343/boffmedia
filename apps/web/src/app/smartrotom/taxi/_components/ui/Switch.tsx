import type { ButtonHTMLAttributes } from "react"
import { cn } from "@/lib/utils"

const TRACK =
  "relative h-6 w-[2.625rem] shrink-0 rounded-xl border border-solid transition-colors duration-200 " +
  "after:absolute after:left-0.5 after:top-0.5 after:h-[1.125rem] after:w-[1.125rem] after:rounded-full " +
  "after:transition-[transform,background-color] after:duration-200 after:ease-tx"

const trackSkin = (on: boolean) =>
  on
    ? "bg-tx-blue-600 border-tx-blue-500 after:translate-x-[18px] after:bg-white"
    : "bg-tx-surface-2 border-tx-line-2 after:bg-tx-txt-2"

/**
 * A blue toggle — structure, not spend. A real control: a button with `role="switch"`,
 * focusable, disableable. It needs an accessible name (`label`, or an `aria-labelledby`).
 */
export function Switch({
  on,
  onChange,
  label,
  className,
  disabled,
  ...props
}: {
  on: boolean
  onChange: (next: boolean) => void
  /** Accessible name, used as `aria-label`. */
  label?: string
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange">) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(TRACK, trackSkin(on), "disabled:pointer-events-none disabled:opacity-50", className)}
      {...props}
    />
  )
}

/** The same track, presentational: only for a row that is itself the control and announces the state. */
export function SwitchTrack({ on }: { on: boolean }) {
  return <span aria-hidden="true" className={cn(TRACK, trackSkin(on))} />
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={cn("block animate-pulse rounded-tx-sm bg-tx-surface-2 motion-reduce:animate-none", className)} />
}
