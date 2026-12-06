"use client"

import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Wigglypop's button. Five variants, and the split matters:
 *
 * · `accent`  — the pink gradient, dark ink. Exactly ONE per view, on the action that
 *   view exists for (Comprar, Publicar, Pagar). Two on a screen and neither reads.
 * · `neutral` — white, 1.5px plum border. Everything else.
 * · `soft`    — a pink tint, for the second-best action next to an accent button.
 * · `ghost`   — no chrome until hovered. Back links, dismissals, table row actions.
 * · `bad`     — reveals rose on hover only. Destructive, and never pre-alarming.
 *
 * Heights are 32 / 40 / 48 and Input, PriceInput and Select share them.
 * The press is a scale-down on the bouncy ease (`ease-wp`, which overshoots). That
 * squish is the system's whole personality — it is why the buttons feel inflated.
 */

type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad"
type Size = "sm" | "md" | "lg"

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: Variant
  /** Fixed heights 32 / 40 / 48. */
  size?: Size
  /** Square at the chosen height, for an icon on its own. Always pair with an `aria-label`. */
  iconOnly?: boolean
  /** Pending action: keeps the width, shows a spinner, sets `aria-busy`, stops clicks. */
  loading?: boolean
  children?: ReactNode
}

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[0.78125rem]",
  md: "h-10 px-[0.9375rem] text-[0.84375rem]",
  lg: "h-12 px-5 text-[0.9375rem]",
}

const SQUARES: Record<Size, string> = {
  sm: "h-8 w-8 px-0 text-[0.78125rem]",
  md: "h-10 w-10 px-0 text-[0.84375rem]",
  lg: "h-12 w-12 px-0 text-[0.9375rem]",
}

const VARIANT: Record<Variant, string> = {
  neutral:
    "bg-white border-wp-line/46 text-wp-fg shadow-wp-btn hover:bg-wp-bg-soft hover:border-wp-accent hover:text-wp-accent-ink",
  accent:
    "wp-grad-primary border-transparent text-wp-on-accent shadow-wp-primary hover:brightness-[1.04]",
  soft: "bg-wp-accent/[.14] border-transparent text-wp-accent-ink shadow-none hover:bg-wp-accent/[.24]",
  ghost: "bg-transparent border-transparent text-wp-fg shadow-none hover:bg-wp-panel-2",
  bad: "bg-white border-wp-line/46 text-wp-fg shadow-wp-btn hover:bg-wp-rose/[.14] hover:border-wp-rose/50 hover:text-wp-rose-ink",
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

const HOVER = "hover:-translate-y-px active:translate-y-0 active:scale-[.98]"

/**
 * The button skin as a class string, for a navigation <Link> that must look like a button
 * (never wrap a Button in a Link: that is two nested tab stops). Includes the hover lift.
 */
export function buttonClasses({
  variant = "accent",
  size = "md",
  iconOnly = false,
  hover = false,
}: { variant?: Variant; size?: Size; iconOnly?: boolean; hover?: boolean } = {}) {
  return cn(
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-wp-sm border-wp font-wp font-extrabold",
    "transition-[transform,background,border-color,box-shadow,filter] duration-150 ease-wp",
    "motion-reduce:transform-none",
    iconOnly ? SQUARES[size] : SIZES[size],
    VARIANT[variant],
    hover && HOVER,
  )
}

export function Button({
  variant = "accent",
  size = "md",
  iconOnly = false,
  loading = false,
  className,
  children,
  type = "button",
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        buttonClasses({ variant, size, iconOnly }),
        // Disabled: .5, no hover, no pointer events. Loading keeps full colour.
        disabled && !loading ? "pointer-events-none opacity-50" : loading ? "pointer-events-none" : HOVER,
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <Spinner />
          {/* Kept in flow, only hidden: the width does not move and the name stays. */}
          <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  )
}
