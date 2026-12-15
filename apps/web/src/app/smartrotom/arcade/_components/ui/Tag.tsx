import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** `neutral` is the quiet default; the rest are role hues (cyan = lit, lime = confirmed). */
export type TagVariant = "neutral" | "cyan" | "magenta" | "violet" | "amber" | "lime"
/** Alias for the maps that carry a Tag variant. */
export type ArTone = TagVariant

export interface ArTagProps {
  children: ReactNode
  variant?: TagVariant
  size?: "sm" | "md" | "lg"
  className?: string
}

const VARIANT: Record<TagVariant, string> = {
  cyan: "border-ar-acc/70 text-ar-acc",
  magenta: "border-ar-bad/70 text-ar-bad",
  violet: "border-ar-c4/70 text-ar-c4",
  amber: "border-ar-acc/70 text-ar-acc",
  lime: "border-ar-ok/70 text-ar-ok",
  neutral: "border-ar-line text-ar-ink-dim",
}

const SIZE = {
  sm: "min-h-6 px-2 text-[12px]",
  md: "min-h-6 px-2 text-[13px]",
  lg: "min-h-7 px-3 text-[13px]",
} as const

export function Tag({ children, variant = "cyan", size = "sm", className }: ArTagProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border-2 bg-transparent font-ar font-bold",
        SIZE[size],
        VARIANT[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
