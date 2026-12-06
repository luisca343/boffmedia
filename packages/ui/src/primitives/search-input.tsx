import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Icon } from "./icon"
import { INPUT_BASE, INPUT_SIZE } from "./input"

export interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Fired on Enter. A search that only runs a *local* filter needs nothing
   *  here; one that hits the network (a gallery lookup, a catalogue query) does,
   *  and every such call site used to hand-roll its own `<input>` purely to get
   *  this one handler back. */
  onSubmit?: () => void
  /** Fired on Escape when the field is non-empty; the field also clears itself. */
  onCancel?: () => void
  /** `sm` 32px · `md` 40px (default) · `lg` 48px, the hero search on a landing.
   *  The same control ladder as Input, Select and Button. */
  size?: "sm" | "md" | "lg"
  /** Defaults to the placeholder; set it when the placeholder is decorative. */
  "aria-label"?: string
  autoFocus?: boolean
  className?: string
}

export function SearchInput({ value, onChange, placeholder, onSubmit, onCancel, size = "md", "aria-label": explicitName, autoFocus, className }: SearchInputProps) {
  const t = useT()
  const resolvedPlaceholder = placeholder ?? t("searchPlaceholder")
  const sm = size === "sm"
  const lg = size === "lg"
  return (
    <div className={cn("relative", className)}>
      {/* The input comes FIRST and the icon after it: the input is positioned
          (cut-tag-edge) with an opaque fill, so a positioned sibling earlier in
          the DOM would be painted over by it. */}
      <input
        className={cn(
          INPUT_BASE,
          INPUT_SIZE[size],
          sm ? "pl-8" : lg ? "pl-11" : "pl-[2.375rem]",
          value && "pr-9",
        )}
        aria-label={explicitName ?? resolvedPlaceholder}
        placeholder={resolvedPlaceholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onSubmit) {
            e.preventDefault()
            onSubmit()
          } else if (e.key === "Escape" && value) {
            e.preventDefault()
            onChange("")
            onCancel?.()
          }
        }}
      />
      {/* Centred against a box the height of the input itself (top-0 + the
          control height), not against the root: a root stretched by a grid or
          flex parent would drag a top-1/2 icon below the input's centre. */}
      <span
        className={cn(
          "absolute top-0 grid place-items-center pointer-events-none text-txt-dim",
          sm ? "h-control-sm left-2.5" : lg ? "h-control-lg left-4" : "h-control-md left-[0.8125rem]",
        )}
      >
        <Icon data-search-icon name="search" size={sm ? 14 : lg ? 18 : 16} />
      </span>
      {value ? (
        <button
          type="button"
          aria-label={t("clearSearch")}
          onClick={() => onChange("")}
          className={cn("absolute right-2 grid place-items-center size-6 text-txt-dim cursor-pointer hover:text-txt transition-colors duration-fast ease-std focus-ring", sm ? "top-1" : lg ? "top-3" : "top-2")}
        >
          <Icon name="x" size={14} />
        </button>
      ) : null}
    </div>
  )
}
