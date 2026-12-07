import type { InputHTMLAttributes, Ref } from "react"
import { cx } from "./cx"
import { SearchIcon, XIcon } from "./icons"

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "type" | "aria-label" | "value"> {
  /** The accessible name of the input: the field has no visible label. */
  label: string
  value: string
  inputRef?: Ref<HTMLInputElement>
  /** With text in the field, a 32 px clear button shows. Omit for a field without one. */
  onClear?: () => void
  /** The clear button's accessible name ("Borrar la búsqueda"). */
  clearLabel?: string
  className?: string
}

/**
 * The field of Twitch-Kit: the wrapping label draws the 2 px focus ring on
 * `focus-within`; the input inside sets `focus-visible:outline-none` so exactly
 * one ring shows (D-30). The border turns `mtw-pick` while it holds a query.
 * Disabled dims through the opacity token.
 */
export function SearchField({ label, value, inputRef, onClear, clearLabel, className, disabled, ...rest }: SearchFieldProps) {
  const filled = value.length > 0
  return (
    <label
      className={cx(
        "box-border flex h-mtw-field items-center gap-2.5 rounded-mtw border bg-mtw-surface pl-3 pr-1 text-mtw-ink-3 focus-within:shadow-mtw-focus mtw-short:h-mtw-field-short",
        filled ? "border-mtw-pick" : "border-mtw-line-2",
        disabled && "cursor-not-allowed opacity-mtw-disabled",
        className,
      )}
    >
      <SearchIcon size={18} className="shrink-0" />
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        value={value}
        disabled={disabled}
        className="h-9 min-w-0 flex-1 border-0 bg-transparent font-mtw text-mtw-body text-mtw-ink placeholder:text-mtw-ink-3 focus-visible:outline-none mtw-short:h-8 [&::-webkit-search-cancel-button]:hidden"
        {...rest}
      />
      {onClear && filled && (
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-mtw text-mtw-ink-2 transition-colors hover:text-mtw-ink"
        >
          <XIcon size={16} />
        </button>
      )}
    </label>
  )
}
