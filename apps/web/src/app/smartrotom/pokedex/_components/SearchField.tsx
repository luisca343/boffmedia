"use client"
import { SearchIcon } from "@boffmedia/ui"

/** The Pokédex search box: labelled, full width, orange focus like the index. */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pk-surface-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg bg-white/[0.03] py-2.5 pl-9 pr-3 text-[0.875rem] text-pk-surface-50 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] outline-none transition-shadow placeholder:text-pk-surface-500 focus-visible:shadow-[inset_0_0_0_1px_rgba(251,146,60,.7),0_0_0_3px_rgba(251,146,60,.15)]"
      />
    </label>
  )
}
