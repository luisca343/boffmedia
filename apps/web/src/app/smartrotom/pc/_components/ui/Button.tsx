import { forwardRef, type ButtonHTMLAttributes } from "react"

type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad"
type Size = "sm" | "md" | "lg"

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: Variant
  /** Fixed heights 32 / 40 / 48. Input and Select share them. */
  size?: Size
  /** Square at the chosen height, for a lone glyph. Always pair with an `aria-label`. */
  iconOnly?: boolean
  /**
   * Pending action: keeps the width, swaps the label for a spinner, sets `aria-busy`
   * and stops clicks.
   */
  loading?: boolean
  /** Lit state — a toggle that is currently on. */
  active?: boolean
  /**
   * The lit skin, when the accent is the wrong tone (multi-select is cyan everywhere).
   * Pass a full border/background/text trio — it *replaces* the variant, so a partial
   * one would leave the element with no background at all.
   */
  activeClass?: string
}

const BASE =
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pc-sm border font-pc font-semibold " +
  "transition-[transform,background-color,border-color,box-shadow,color] duration-150 " +
  "active:translate-y-px active:scale-[.99]"

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[0.78125rem]",
  md: "h-10 px-[0.875rem] text-[0.84375rem]",
  lg: "h-12 px-5 text-[0.9375rem]",
}

const SQUARES: Record<Size, string> = {
  sm: "h-8 w-8 px-0 text-[0.78125rem]",
  md: "h-10 w-10 px-0 text-[0.84375rem]",
  lg: "h-12 w-12 px-0 text-[0.9375rem]",
}

const VARIANTS: Record<Variant, string> = {
  // The primary action: deeper fill so the white label clears 4.5:1.
  accent:
    "border-transparent bg-gradient-to-b from-pc-accent-deep to-pc-accent-deep-2 text-white " +
    "shadow-[0_6px_18px_-8px_rgb(47_123_240_/_.9)] hover:brightness-110",
  neutral: "border-pc-line-strong bg-pc-panel-2 text-pc-fg hover:bg-[rgb(50_66_94_/_.7)]",
  soft: "border-transparent bg-pc-accent/[.16] text-pc-accent hover:bg-pc-accent/[.26]",
  ghost: "border-transparent bg-transparent text-pc-fg hover:bg-pc-panel-2",
  // Destructive reads as destructive at rest: rose stroke, rose label.
  bad: "border-pc-rose/60 bg-transparent text-pc-rose hover:bg-pc-rose/[.18]",
}

/**
 * Lit toggles borrow the accent. This *replaces* the variant's skin rather than
 * layering over it: Tailwind emits the `pc-*` colours alphabetically, so
 * `border-pc-accent` lands before `border-pc-line-strong` in the stylesheet and would
 * lose to it — a lit toggle would render identical to an unlit one. Only one
 * border/background/text colour class is ever on the element, so order cannot decide.
 */
const ACTIVE = "border-pc-accent bg-pc-accent/[.16] text-pc-accent"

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

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "accent",
    size = "md",
    iconOnly = false,
    loading = false,
    active = false,
    activeClass = ACTIVE,
    disabled,
    className = "",
    type = "button",
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={[
        BASE,
        iconOnly ? SQUARES[size] : SIZES[size],
        active ? activeClass : VARIANTS[variant],
        // Disabled: .5, no hover, no pointer events. Loading keeps full colour.
        disabled && !loading ? "opacity-50" : "",
        disabled || loading ? "pointer-events-none" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {loading ? (
        <>
          <Spinner />
          {/* Kept in flow, only hidden from sight: the width does not move and the name stays. */}
          <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  )
})
