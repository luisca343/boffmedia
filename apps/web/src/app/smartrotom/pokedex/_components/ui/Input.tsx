"use client"

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The Pokédex text field. Border change on focus plus the scope outline (never a
 * suppressed outline). `icon` is an optional leading glyph, decoration only.
 */
export type InputSize = "sm" | "md" | "lg"

const SIZE: Record<InputSize, string> = {
  sm: "h-8 rounded-lg px-2.5 text-[0.8125rem]",
  md: "h-9 rounded-lg px-3 text-[0.875rem]",
  lg: "h-11 rounded-xl px-3.5 text-[0.875rem]",
}
const WITH_ICON: Record<InputSize, string> = { sm: "pl-8", md: "pl-9", lg: "pl-[2.625rem]" }
const ICON_POS: Record<InputSize, string> = { sm: "left-2.5", md: "left-3", lg: "left-3.5" }

/** Class recipe, also used by the native <select> in the stats calculator so both read as one control. */
export function inputClass(size: InputSize = "md", hasIcon = false) {
  return cn(
    "w-full bg-white/[0.04] font-pk text-pk-surface-50 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)] transition-[box-shadow,background-color] placeholder:text-pk-surface-400",
    "hover:bg-white/[0.06] focus-visible:bg-white/[0.06] focus-visible:shadow-[inset_0_0_0_1px_var(--pk-accent-ui,#fb923c)]",
    "disabled:pointer-events-none disabled:opacity-50",
    SIZE[size],
    hasIcon && WITH_ICON[size],
  )
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  size?: InputSize
  icon?: ReactNode
  /** Class for the wrapper that holds the icon (only rendered when `icon` is set). */
  wrapperClassName?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = "md", icon, className, wrapperClassName, ...rest },
  ref,
) {
  const field = <input ref={ref} {...rest} className={cn(inputClass(size, !!icon), className)} />
  if (!icon) return field
  return (
    <span className={cn("relative block", wrapperClassName)}>
      <span
        aria-hidden="true"
        className={cn("pointer-events-none absolute top-1/2 grid -translate-y-1/2 place-items-center text-pk-surface-400", ICON_POS[size])}
      >
        {icon}
      </span>
      {field}
    </span>
  )
})
