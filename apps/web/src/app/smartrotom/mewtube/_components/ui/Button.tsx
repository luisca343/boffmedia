import Link from "next/link"
import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export type ButtonVariant = "accent" | "outline" | "soft" | "quiet" | "text" | "on"
export type ButtonSize = "md" | "lg"

/** Fill, border and the named hover and pressed states of Tube-Kit (D-28). `active:` comes after `hover:`. */
const VARIANT: Record<ButtonVariant, string> = {
  accent: "bg-mtb-accent text-mtb-accent-ink hover:bg-mtb-accent-hover active:bg-mtb-accent-pressed",
  outline:
    "border border-mtb-line-3 text-mtb-ink hover:border-mtb-outline-hover-line hover:bg-mtb-outline-hover active:border-mtb-outline-pressed-line active:text-mtb-ink-pressed",
  soft: "bg-mtb-raised text-mtb-ink hover:text-mtb-soft-hover-ink active:bg-mtb-soft-pressed active:text-mtb-ink-pressed",
  quiet:
    "border border-mtb-line-2 text-mtb-ink-2 hover:border-mtb-outline-hover-line hover:bg-mtb-outline-hover active:border-mtb-outline-pressed-line active:text-mtb-ink-pressed",
  text: "text-mtb-ink hover:text-mtb-accent-text",
  /** A toggle that is switched on (Siguiendo, a saved video): the accent outline of Tube-Watch. */
  on: "border border-mtb-accent text-mtb-accent-text hover:bg-mtb-outline-hover active:text-mtb-ink-pressed",
}

const BASE =
  "inline-flex max-w-full items-center justify-center gap-2 whitespace-nowrap font-mtb transition-colors"
const SIZE: Record<ButtonSize, string> = {
  md: "h-10 rounded-mtb-lg px-[18px] text-mtb-meta font-semibold",
  lg: "h-12 rounded-mtb-xl px-6 font-mtb-display text-mtb-card",
}
/** "Mostrar más" and friends: a 32 px target with no fill. */
const TEXT_SIZE = "h-8 text-mtb-meta font-semibold"
const DISABLED = "cursor-not-allowed opacity-mtb-disabled"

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
 * MewTube button. A real `<a>` when it has a destination, a real `<button>`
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
  const classes = cx(
    BASE,
    variant === "text" ? TEXT_SIZE : SIZE[size],
    VARIANT[variant],
    disabled && DISABLED,
    className,
  )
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
