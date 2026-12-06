"use client"
import { SearchIcon } from "@boffmedia/ui"
import { Input } from "./ui"

/** The Pokédex search box: labelled, full width. A thin wrapper over the kit Input. */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="block">
      <span className="sr-only">{placeholder}</span>
      <Input
        type="search"
        size="md"
        icon={<SearchIcon className="h-4 w-4" />}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
