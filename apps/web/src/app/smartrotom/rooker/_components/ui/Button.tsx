import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Rooker's button. Five voices plus the stateful Follow pair, one shape: the control
 * radius of the reader's style (`rounded-rk`: 11px in Plumaje, a pill in Clásico).
 *
 * `accent` hovers by *filtering* rather than by swapping the background colour. The
 * background is `rgb(var(--rk-accent))`, a live custom property, and Chromium strands
 * a colour transition whose endpoint is a var() — the button gets stuck mid-fade.
 * Brightness is applied by the compositor and sidesteps it entirely.
 *
 * `follow` / `following` are the inverse-fill pair ("Seguir" is solid ink on the
 * canvas, "Siguiendo" is an outline that turns red on hover to say "dejar de seguir").
 * They are named extras rather than grammar slots: they only make sense as a pair
 * and appear in four different places.
 */
type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "follow" | "following"
type Size = "sm" | "md" | "lg"

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: Variant
  /** Fixed heights 32 / 40 / 48. */
  size?: Size
  /** Pending action: label stays in flow but invisible, a spinner takes its place. */
  loading?: boolean
  /** Square at the chosen height, for a lone glyph. Always pair with an `aria-label`. */
  iconOnly?: boolean
  children: ReactNode
  block?: boolean
}

const VARIANT: Record<Variant, string> = {
  accent: "bg-rk-accent text-rk-accent-fg transition-[filter,opacity] hover:brightness-[.93]",
  neutral: "border border-rk-line-strong text-rk-fg transition-colors hover:bg-rk-elevated",
  soft: "bg-rk-accent/15 text-rk-accent-ink transition-colors hover:bg-rk-accent/25",
  ghost: "text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg",
  bad: "border border-rk-bad text-rk-bad-ink transition-colors hover:bg-rk-bad/10",
  follow: "bg-rk-fg text-rk-bg transition-[filter] hover:brightness-90",
  following:
    "border border-rk-line-strong text-rk-fg transition-colors hover:border-rk-bad/50 hover:bg-rk-bad/10 hover:text-rk-bad-ink",
}

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-[0.8125rem]",
  md: "h-10 px-4 text-[0.875rem]",
  lg: "h-12 px-5 text-[1rem]",
}

const SQUARE: Record<Size, string> = {
  sm: "h-8 w-8 px-0 text-[0.8125rem]",
  md: "h-10 w-10 px-0 text-[0.875rem]",
  lg: "h-12 w-12 px-0 text-[1rem]",
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-spin motion-reduce:animate-none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Button({
  variant = "accent",
  size = "md",
  loading = false,
  iconOnly = false,
  children,
  block,
  className,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "relative inline-flex flex-none items-center justify-center gap-2 whitespace-nowrap rounded-rk font-bold leading-none",
        iconOnly ? SQUARE[size] : SIZE[size],
        VARIANT[variant],
        // Disabled: reduced opacity, no hover, no pointer events. Loading keeps full colour.
        disabled && !loading && "opacity-[.45]",
        (disabled || loading) && "pointer-events-none",
        block && "w-full",
        className,
      )}
    >
      {loading ? (
        <>
          <Spinner />
          <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  )
}
