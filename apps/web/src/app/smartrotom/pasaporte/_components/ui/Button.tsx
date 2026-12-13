// Two voices. FOIL ON THE DESK: `accent` (struck gold), with `neutral` / `soft` / `ghost` for the
// chrome around it. INK ON PAPER: `paper` (solid) and `line` (outlined), the only variants that
// are legible on a page — desk ink on paper is invisible.

import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "paper" | "line"
type Size = "sm" | "md" | "lg"

const BASE =
  "relative inline-flex items-center justify-center gap-[0.4375rem] whitespace-nowrap rounded-[10px] border font-ps font-semibold tracking-[.02em] " +
  "transition-[background-color,border-color,color,box-shadow,filter] duration-200 " +
  "disabled:opacity-50 disabled:pointer-events-none"

const SIZES: Record<Size, string> = {
  sm: "h-8 px-2.5 text-[0.75rem]",
  md: "h-10 px-[0.8125rem] text-[0.78125rem]",
  lg: "h-12 px-4 text-[0.875rem]",
}

const SQUARES: Record<Size, string> = {
  sm: "h-8 w-8 px-0 text-[0.75rem]",
  md: "h-10 w-10 px-0 text-[0.78125rem]",
  lg: "h-12 w-12 px-0 text-[0.875rem]",
}

const VARIANTS: Record<Variant, string> = {
  // Struck gold: the label goes near-black because foil is a light surface, and a muted
  // chrome grey on it would be unreadable.
  accent:
    "border-ps-gild bg-gradient-to-br from-ps-gild-hi to-ps-gild text-ps-desk-lo shadow-[0_0_14px_rgb(var(--ps-gild)/.4)] hover:from-ps-gild-hi hover:to-ps-gild-hi",
  neutral:
    "border-ps-gild/18 bg-white/[.03] text-ps-chrome-muted hover:border-ps-chrome-subtle hover:bg-white/[.06] hover:text-ps-chrome-fg",
  soft: "border-transparent bg-ps-gild/[.16] text-ps-gild-hi hover:bg-ps-gild/[.26]",
  ghost: "border-transparent bg-transparent text-ps-chrome-muted hover:bg-white/[.06] hover:text-ps-chrome-fg",
  // Solid red with a white label (white on the bad ink is above 6:1).
  bad: "border-ps-bad bg-ps-bad text-white hover:brightness-110",
  // INK ON PAPER, solid — the primary action on a page or a slip (open, replay, open the ficha).
  paper:
    "border-ps-ink bg-ps-ink text-ps-paper shadow-[0_2px_0_rgba(0,0,0,.3)] hover:border-ps-ink-soft hover:bg-ps-ink-soft",
  // INK ON PAPER, outlined — the quiet action on a page (try again, copy).
  line: "border-ps-ink/40 bg-white/45 text-ps-ink hover:bg-white/80",
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: Variant
  /** Fixed heights 32 / 40 / 48. */
  size?: Size
  /** Pending: label kept in flow but invisible, spinner centred, clicks stop. */
  loading?: boolean
  children?: ReactNode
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

function Body({ loading, children }: { loading: boolean; children?: ReactNode }) {
  if (!loading) return <>{children}</>
  return (
    <>
      <Spinner />
      <span className="inline-flex items-center justify-center gap-[0.4375rem] opacity-0">{children}</span>
    </>
  )
}

export function Button({
  variant = "accent",
  size = "md",
  loading = false,
  disabled,
  className,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(BASE, SIZES[size], VARIANTS[variant], loading && "pointer-events-none", className)}
      {...rest}
    >
      <Body loading={loading}>{children}</Body>
    </button>
  )
}

/**
 * The square variant. `aria-label` is required — there is no visible label to read.
 * `pressed` is the toggle state: it sets `aria-pressed` and lights the gold foil.
 */
export function IconButton({
  variant,
  size = "md",
  pressed,
  loading = false,
  disabled,
  className,
  type = "button",
  children,
  "aria-label": ariaLabel,
  ...rest
}: Omit<ButtonProps, "variant"> & { variant?: Variant; pressed?: boolean; "aria-label": string }) {
  const resolved: Variant = variant ?? (pressed ? "accent" : "neutral")
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(BASE, SQUARES[size], VARIANTS[resolved], loading && "pointer-events-none", className)}
      {...rest}
    >
      <Body loading={loading}>{children}</Body>
    </button>
  )
}
