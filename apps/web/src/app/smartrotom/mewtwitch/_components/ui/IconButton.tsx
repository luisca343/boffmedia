import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "aria-label"> {
  /** The accessible name. Required: an icon button has no visible text. */
  label: string
  /** Wider than square when the content is mono text ("AUTO"). */
  wide?: boolean
  className?: string
  children: ReactNode
}

/** 40 px icon button (Twitch-Live .ib). `label` always reaches the DOM as `aria-label`. */
export function IconButton({ label, wide, className, children, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        "grid h-10 shrink-0 place-items-center rounded-mtw text-mtw-ink transition-colors hover:text-mtw-pick-soft",
        wide ? "px-2.5 font-mtw-mono text-mtw-num font-semibold" : "w-10",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
