import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "aria-label"> {
  /** The accessible name. Required: an icon button has no visible text. */
  label: string
  /** Wider than square when the content is text ("1×"). */
  wide?: boolean
  /** The 36 px width the player uses in a narrow box. */
  narrow?: boolean
  className?: string
  children: ReactNode
}

/** 40 px icon button (Tube-Watch .ib). `label` always reaches the DOM as `aria-label`. */
export function IconButton({ label, wide, narrow, className, children, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        "grid h-10 shrink-0 place-items-center rounded-mtb-md text-mtb-ink transition-colors hover:text-mtb-accent-text",
        wide ? "px-2.5 font-mtb text-mtb-meta font-semibold" : narrow ? "w-9" : "w-10",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
