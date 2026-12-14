"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "./Icon"

/**
 * The search field: 42px, the control radius of the reader's style (a pill in Clásico),
 * with the glyph inside on the left. The border turns accent on focus.
 *
 * Submitting navigates to /buscar rather than filtering in place, so a search is a URL
 * and can be linked, shared and gone back to.
 */
export interface SearchBarProps {
  defaultValue?: string
  /** Search-as-you-type on the /buscar screen itself; the rail's copy navigates. */
  onChange?: (value: string) => void
  autoFocus?: boolean
  className?: string
}

export function SearchBar({ defaultValue = "", onChange, autoFocus, className }: SearchBarProps) {
  const router = useRouter()
  const t = useTranslations("rooker")
  const [value, setValue] = useState(defaultValue)

  const set = (v: string) => {
    setValue(v)
    onChange?.(v)
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        const q = value.trim()
        if (!onChange && q) router.push(`/smartrotom/rooker/buscar?q=${encodeURIComponent(q)}`)
      }}
      className={cn(
        "group flex h-[2.625rem] items-center gap-2.5 rounded-rk border border-rk-line-strong bg-rk-card px-3 transition-colors",
        "focus-within:border-rk-accent-ink focus-within:ring-1 focus-within:ring-rk-accent-ink",
        className,
      )}
    >
      <Icon
        name="search"
        size={18}
        className="flex-none text-rk-fg-muted group-focus-within:text-rk-accent-ink"
      />
      <input
        value={value}
        onChange={(e) => set(e.target.value)}
        autoFocus={autoFocus}
        aria-label={t("searchBar.ariaLabel")}
        placeholder={t("searchBar.placeholder")}
        className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-rk-fg outline-none placeholder:text-rk-fg-subtle"
      />
      {value && (
        <button
          type="button"
          onClick={() => set("")}
          aria-label={t("searchBar.clearAriaLabel")}
          className="grid h-6 w-6 flex-none place-items-center rounded-full bg-rk-raised text-rk-fg transition-colors hover:bg-rk-line-strong"
        >
          <Icon name="close" size={12} />
        </button>
      )}
    </form>
  )
}
