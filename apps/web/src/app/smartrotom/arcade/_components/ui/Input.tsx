"use client"

import { forwardRef, type InputHTMLAttributes } from "react"
import { cn } from "@/lib/utils"

export type ArInputSize = "sm" | "md" | "lg"

export interface ArInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Fixed heights 32 / 40 / 48. */
  size?: ArInputSize
}

const SIZE: Record<ArInputSize, string> = {
  sm: "h-8 px-3 text-[0.75rem]",
  md: "h-10 px-3.5 text-[0.8125rem]",
  lg: "h-12 px-4 text-[0.875rem]",
}

export const Input = forwardRef<HTMLInputElement, ArInputProps>(function Input(
  { size = "md", className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full rounded-lg border border-white/10 bg-black/45",
        "font-ar-mono text-ar-ink placeholder:text-ar-ink-muted",
        SIZE[size],
        "focus:border-ar-cyan/50 focus:bg-black/60",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...rest}
    />
  )
})
