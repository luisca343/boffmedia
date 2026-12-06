"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "./Icon"

/**
 * The search field. Fills with the card colour at rest and switches to the canvas with
 * an accent border on focus — the field "lifts out" of the rail rather than glowing.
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
        "group flex h-11 items-center gap-2.5 rounded-rk-pill border border-transparent bg-rk-card px-3.5 transition-colors",
        "focus-within:border-rk-accent focus-within:bg-rk-bg",
        className,
      )}
    >
      <Icon
        name="search"
        size={18}
        className="flex-none text-rk-fg-subtle group-focus-within:text-rk-accent-ink"
      />
      <input
        value={value}
        onChange={(e) => set(e.target.value)}
        autoFocus={autoFocus}
        aria-label={t("searchBar.ariaLabel")}
        placeholder={t("searchBar.placeholder")}
        className="min-w-0 flex-1 bg-transparent text-[0.90625rem] text-rk-fg placeholder:text-rk-fg-subtle"
      />
      {value && (
        <button
          type="button"
          onClick={() => set("")}
          aria-label={t("searchBar.clearAriaLabel")}
          className="grid h-6 w-6 flex-none place-items-center rounded-full bg-rk-line-strong text-rk-fg transition-colors hover:bg-rk-hover"
        >
          <Icon name="close" size={12} />
        </button>
      )}
    </form>
  )
}
