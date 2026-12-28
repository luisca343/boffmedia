import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Garaje button. `accent` is the one main action of a panel, `outline` everything beside it, `danger` what takes
 * something away. `loading` disables it and marks it busy, so a second press is never sent while the game answers.
 */
export interface GjButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "accent" | "outline" | "danger"
  /** Fills the width of its panel. */
  wide?: boolean
  /** Present on toggles. Sets aria-pressed. */
  pressed?: boolean
  loading?: boolean
}

export function GjButton({ tone = "accent", wide, pressed, loading = false, disabled, className, type = "button", ...rest }: GjButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={pressed}
      data-tone={tone}
      className={cn("gj-btn", wide && "gj-btn-wide", className)}
    />
  )
}
