import { useNsT } from "../i18n"
import { cn } from "../cn"
import { SearchInput } from "../primitives"

export interface DkSearchProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  "aria-label"?: string
  className?: string
}

/** The datakit's name for the shared `SearchInput` at bar density. The field
 *  itself (chamfer, focus ring, clear button, Escape-to-clear) has one
 *  definition in this package's primitives; only the namespaced placeholder is
 *  local. */
export function DkSearch({ value, onChange, placeholder, "aria-label": ariaLabel, className }: DkSearchProps) {
  const t = useNsT("common.dkExtras")
  const ph = placeholder ?? t("searchPh")
  return (
    <SearchInput
      size="sm"
      value={value}
      onChange={onChange}
      placeholder={ph}
      aria-label={ariaLabel ?? ph}
      className={cn("min-w-0", className)}
    />
  )
}
