"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { GpCloseIcon, GpSearchIcon } from "./icons"

/**
 * The destinations search (design 81): a 52 px soft field with a magnifier. Esc clears the field
 * while it has focus, and the clear control is a real button so the reset also works with a
 * pointer or a screen reader.
 */
export function GpSearchField({
  id,
  label,
  placeholder,
  clearLabel,
  value,
  onChange,
  className,
}: {
  id: string
  label: string
  placeholder: string
  clearLabel: string
  value: string
  onChange: (next: string) => void
  className?: string
}) {
  return (
    <div className={cn("relative flex h-[52px] items-center gap-3 rounded-[16px] bg-[#EDF3F5] pl-4 pr-1 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-gp-ink", className)}>
      <GpSearchIcon className="h-5 w-5 shrink-0 text-gp-ink/70" />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.stopPropagation()
            onChange("")
          }
        }}
        className="min-w-0 flex-1 bg-transparent font-gp text-[1rem] text-gp-ink outline-none placeholder:text-gp-ink/60"
      />
      {value ? (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => onChange("")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-gp-ink hover:bg-gp-ink/10"
        >
          <GpCloseIcon className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}
