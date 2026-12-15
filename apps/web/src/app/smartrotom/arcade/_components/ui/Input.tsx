"use client"

import { forwardRef, type InputHTMLAttributes } from "react"
import { cn } from "@/lib/utils"

export type ArInputSize = "sm" | "md" | "lg"

export interface ArInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Fixed heights 36 / 44 / 56. */
  size?: ArInputSize
}

const SIZE: Record<ArInputSize, string> = {
  sm: "h-9 px-3 text-[14px]",
  md: "h-11 px-3.5 text-[15px]",
  lg: "h-14 px-4 text-[18px]",
}

export const Input = forwardRef<HTMLInputElement, ArInputProps>(function Input(
  { size = "md", className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full rounded-lg border-2 border-ar-line bg-ar-bg-2",
        "font-ar text-ar-ink placeholder:text-ar-dim",
        SIZE[size],
        "focus:border-ar-acc",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...rest}
    />
  )
})
