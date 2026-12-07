import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

interface ChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "aria-pressed"> {
  /** The toggle state. Always exposed as `aria-pressed`. */
  pressed: boolean
  className?: string
  children: ReactNode
}

/** 40 px toggle chip (Tube-Cortos .chip): the label is all it says, no counts. Only colour transitions. */
export function Chip({ pressed, className, children, type = "button", ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cx(
        "inline-flex h-10 items-center justify-center whitespace-nowrap rounded-mtb-lg border border-mtb-line-2 px-4 font-mtb text-mtb-meta font-semibold transition-colors hover:text-mtb-accent-text",
        pressed ? "border-mtb-line-2 bg-mtb-raised text-mtb-ink" : "text-mtb-ink-2",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
