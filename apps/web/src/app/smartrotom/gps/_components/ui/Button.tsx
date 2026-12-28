import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * GPS button, a small road sign: `accent` is the blue plate with the white rule and there is one at a time, `outline`
 * is what ends or leaves something. `loading` disables it, so a route is never started or ended twice.
 */
export interface GpButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "accent" | "outline"
  wide?: boolean
  loading?: boolean
}

export function GpButton({ tone = "accent", wide, loading = false, disabled, className, type = "button", ...rest }: GpButtonProps) {
  return <button {...rest} type={type} disabled={disabled || loading} aria-busy={loading || undefined} data-tone={tone} className={cn("gp-btn", wide && "gp-btn-wide", className)} />
}
