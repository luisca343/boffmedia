import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Garaje button. `loading` disables the control and marks it busy: a second press while the
 * mod is answering is never sent, whatever the caller does with `onClick`.
 */
export interface GjButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * `accent` is the yellow action, `ink` the outlined secondary on paper, `dark` the outlined
   * secondary on the navy sheet, `ghost` a text-only control.
   */
  tone?: "accent" | "ink" | "dark" | "ghost"
  /** `lg` is the 58 px primary; `compact` is the 44 px secondary. */
  size?: "lg" | "compact"
  /** Present on toggles (Mis marcas, marcado). Sets aria-pressed. */
  pressed?: boolean
  loading?: boolean
}

const TONE = {
  accent: "bg-gj-yellow text-gj-ink border-gj-ink shadow-[0_4px_0_0_#B8961C] hover:-translate-y-px active:translate-y-[2px] active:shadow-[0_2px_0_0_#B8961C]",
  ink: "bg-gj-paper text-gj-ink border-gj-ink shadow-[3px_3px_0_0_rgb(var(--gj-ink))] hover:bg-gj-paper-2 active:translate-y-[2px] active:shadow-none",
  dark: "bg-transparent text-gj-paper border-gj-paper hover:bg-gj-paper/10 active:translate-y-px",
  ghost: "bg-transparent text-gj-ink border-transparent hover:text-gj-coral",
} as const

const SIZE = {
  lg: "min-h-[58px] px-6 text-[1.0625rem] font-extrabold",
  compact: "min-h-[44px] px-4 text-[0.9375rem] font-bold",
} as const

export function GjButton({
  tone = "accent",
  size = "lg",
  pressed,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: GjButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={pressed}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[14px] border-2 border-solid font-gj transition-[transform,background,box-shadow] duration-150",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:translate-y-0",
        TONE[tone],
        SIZE[size],
        pressed && tone === "ink" && "bg-gj-ink text-gj-paper shadow-none",
        pressed && tone === "dark" && "bg-gj-paper text-gj-ink",
        className,
      )}
    >
      {loading ? <span aria-hidden className="inline-block h-3 w-3 animate-pulse rounded-full bg-current" /> : null}
      {children}
    </button>
  )
}
