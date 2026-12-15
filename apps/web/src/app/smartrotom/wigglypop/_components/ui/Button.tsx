"use client"

import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Wigglypop's button («Chicle»). Five variants, and the split matters:
 *
 * · `accent`  — the solid accent. Exactly ONE per view, on the action that view exists
 *   for (Comprar, Publicar, Pagar). Two on a screen and neither reads.
 * · `neutral` — surface fill, 1px control border. Everything else.
 * · `soft`    — an accent tint, for the second-best action next to an accent button.
 * · `ghost`   — no chrome until hovered. Back links, dismissals, table row actions.
 * · `bad`     — destructive text colour; the red tint arrives on hover only.
 *
 * Heights are 32 / 40 / 48 (44 for md on a phone, from the `wp-btn` class itself) and
 * Input, PriceInput and Select share them. The look is the `wp-btn` component class of
 * the .wp-app plugin; this file only chooses the modifiers.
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

const SIZE: Record<Size, string> = {
  sm: "wp-sm",
  md: "",
  lg: "wp-lg",
}

const SQUARE: Record<Size, string> = {
  sm: "h-8 w-8 px-0",
  md: "h-10 w-10 px-0",
  lg: "h-12 w-12 px-0",
}

const VARIANT: Record<Variant, string> = {
  neutral: "",
  accent: "wp-primary",
  soft: "wp-soft",
  ghost: "wp-ghost",
  bad: "wp-danger",
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 -ml-2 -mt-2 h-4 w-4 rounded-full border-[2.5px] border-current border-r-transparent [animation:wpq-spin_.7s_linear_infinite] motion-reduce:animate-none"
    />
  )
}

/**
 * The button skin as a class string, for a navigation <Link> that must look like a button
 * (never wrap a Button in a Link: that is two nested tab stops). `hover` is kept for the
 * old call sites: the lift is gone with the redesign (the class has its own press state).
 */
export function buttonClasses({
  variant = "accent",
  size = "md",
  iconOnly = false,
}: { variant?: Variant; size?: Size; iconOnly?: boolean; hover?: boolean } = {}) {
  return cn("wp-btn relative", VARIANT[variant], SIZE[size], iconOnly && SQUARE[size])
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
        // Loading keeps full colour; disabled drops to .5 (the `wp-app` button:disabled rule).
        loading && "pointer-events-none !opacity-100",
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
