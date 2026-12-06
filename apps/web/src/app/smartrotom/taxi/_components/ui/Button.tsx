import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad"
type Size = "sm" | "md" | "lg"

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Always pass one: the default is `accent`, the amber money voice. */
  variant?: Variant
  /** Taxi stays large for a thumb: 40 / 48 / 56. */
  size?: Size
  /** Square at the chosen height, for a lone glyph. Always pair with an `aria-label`. */
  iconOnly?: boolean
  /** Pending action: label kept in flow but invisible, centred spinner, `aria-busy`, no clicks. */
  loading?: boolean
}

// Focus is drawn by the `.tx-app :focus-visible` scope rule, not here.
const BASE =
  "relative inline-flex items-center justify-center gap-[0.5625rem] whitespace-nowrap rounded-tx-md " +
  "transition-[transform,filter,background-color,color,border-color] duration-150 ease-tx"

const SIZES: Record<Size, string> = {
  sm: "h-10 px-3.5 text-[0.8125rem]",
  md: "h-12 px-4 text-[0.9375rem]",
  lg: "h-14 px-5 text-base",
}

const SQUARES: Record<Size, string> = {
  sm: "h-10 w-10 shrink-0 px-0 text-[0.8125rem]",
  md: "h-12 w-12 shrink-0 px-0 text-[0.9375rem]",
  lg: "h-14 w-14 shrink-0 px-0 text-base",
}

/**
 * The taxi's buttons. Exactly one `accent` is allowed per surface, and it is always the
 * one that spends money — the amber fill IS the money signal in this system, so a second
 * one on the same screen reads as a second charge.
 */
const VARIANTS: Record<Variant, string> = {
  // Pay-and-go. Amber gradient, amber glow, dark ink.
  accent:
    "font-extrabold bg-gradient-to-br from-tx-accent to-tx-accent-deep text-tx-on-accent shadow-tx-glow hover:brightness-105 hover:-translate-y-px active:translate-y-0 active:scale-[.99]",
  // The same shape without the spend — "top up", "cancel to a surface".
  neutral:
    "font-extrabold bg-tx-surface-2 border border-solid border-tx-line-2 text-tx-txt hover:brightness-110",
  // The quiet half of a two-button row.
  soft: "font-bold bg-tx-surface border border-solid border-tx-line text-tx-txt hover:bg-tx-surface-2",
  // Square-friendly, icon-only, sits beside an accent.
  ghost:
    "font-bold bg-tx-surface border border-solid border-tx-line text-tx-txt-2 hover:bg-tx-surface-2 hover:text-tx-txt",
  // Destructive: a solid rose fill with the toast ink, so the label clears 4.5:1 in both themes.
  bad: "font-extrabold bg-tx-bad text-tx-toast-ink hover:brightness-105",
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute left-1/2 top-1/2 h-[1.125rem] w-[1.125rem] -translate-x-1/2 -translate-y-1/2 animate-spin motion-reduce:animate-none"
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
    disabled,
    className,
    type = "button",
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        BASE,
        iconOnly ? SQUARES[size] : SIZES[size],
        VARIANTS[variant],
        // Disabled: .5, no hover, no pointer events. Loading keeps full colour.
        disabled && !loading && "opacity-50",
        (disabled || loading) && "pointer-events-none",
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <Spinner />
          {/* Kept in flow, only hidden from sight: the width does not move and the name stays. */}
          <span className="inline-flex items-center justify-center gap-[0.5625rem] opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  )
})

/** A round icon button — the top bar's controls, a card's close affordance. */
export function IconButton({
  label,
  className,
  children,
  ...props
}: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid h-10 w-10 shrink-0 place-items-center rounded-tx-pill",
        "bg-tx-surface border border-solid border-tx-line text-tx-txt-2",
        "transition-[background-color,color,transform] duration-150 ease-tx",
        "hover:bg-tx-surface-2 hover:text-tx-txt active:scale-95",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
