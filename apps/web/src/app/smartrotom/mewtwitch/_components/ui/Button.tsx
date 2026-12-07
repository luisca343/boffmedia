import Link from "next/link"
import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export type ButtonVariant = "primary" | "outline" | "ghost" | "on"
export type ButtonSize = "sm" | "md"

/** Fill, border and the named hover and pressed states of Twitch-Kit (D-28). `active:` comes after `hover:`. */
const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-mtw-btn text-white hover:shadow-mtw-btn-hover active:bg-mtw-btn-pressed",
  outline:
    "border border-mtw-line-2 text-mtw-ink hover:border-mtw-outline-hover-line hover:bg-mtw-outline-hover hover:text-mtw-outline-hover-line active:border-mtw-outline-pressed-line active:text-mtw-ink-pressed",
  ghost: "text-mtw-ink-2 hover:bg-mtw-ghost-hover hover:text-mtw-ink active:text-mtw-ghost-pressed-ink",
  /** A toggle that is switched on (Siguiendo): the violet outline. */
  on: "border border-mtw-pick text-mtw-pick-soft hover:bg-mtw-outline-hover active:text-mtw-ink-pressed",
}

const BASE =
  "inline-flex max-w-full items-center justify-center gap-2 whitespace-nowrap rounded-mtw font-mtw text-mtw-meta font-semibold transition-colors"
/** 36 px (px 14) or 40 px (px 16). */
const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5",
  md: "h-10 px-4",
}
const DISABLED = "cursor-not-allowed opacity-mtw-disabled"

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Renders a link instead of a button. */
  href?: string
  /** With `href`: opens in a new tab (rel noopener). */
  external?: boolean
  className?: string
  children: ReactNode
}

/**
 * MewTwitch button. A real `<a>` when it has a destination, a real `<button>`
 * otherwise. Only colour transitions: no lift, no scale, no filter.
 */
export function Button({
  variant = "outline",
  size = "md",
  href,
  external,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = cx(BASE, SIZE[size], VARIANT[variant], disabled && DISABLED, className)
  if (href !== undefined) {
    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
          {children}
        </a>
      )
    }
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    )
  }
  return (
    <button type={type} disabled={disabled} className={classes} {...rest}>
      {children}
    </button>
  )
}
