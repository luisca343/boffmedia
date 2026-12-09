"use client"

import type { InputHTMLAttributes } from "react"
import { makeGlyphIcon } from "@/components/smartrotom/behavior/makeIconComponent"
import { Search } from "@boffmedia/ui"
import { cn } from "@/lib/utils"

const SearchIcon = makeGlyphIcon(Search, { size: 14, strokeWidth: 1.5 })

const SIZES = {
  sm: "h-8 text-[0.8125rem]",
  md: "h-10 text-sm",
  lg: "h-12 text-base",
} as const

/** An ink-well search input pressed into the paper, with the lens tucked inside it. */
export function SearchField({
  className,
  size = "md",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: keyof typeof SIZES }) {
  return (
    <div className={cn("relative", className)}>
      <input
        type="search"
        className={cn(
          "w-full rounded-sm border border-ms-ink-3 bg-ms-paper-2 bg-gradient-to-b from-white/30 to-transparent px-3.5 pl-9",
          SIZES[size],
          "font-ms text-ms-ink-1 shadow-[inset_0_2px_4px_rgba(60,40,20,.15)]",
          "placeholder:italic placeholder:text-ms-ink-3 focus-visible:border-ms-ink-1 disabled:pointer-events-none disabled:opacity-50",
        )}
        {...props}
      />
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ms-ink-3">
        <SearchIcon size={14} />
      </span>
    </div>
  )
}
