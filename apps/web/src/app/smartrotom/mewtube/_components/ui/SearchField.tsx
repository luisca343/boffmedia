import type { InputHTMLAttributes, Ref } from "react"
import { cx } from "./cx"
import { SearchIcon } from "./icons"

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "type" | "aria-label"> {
  /** The accessible name of the input: the field has no visible label. */
  label: string
  inputRef?: Ref<HTMLInputElement>
  className?: string
}

/**
 * The search field of Tube-Kit: the wrapping label draws the 2 px focus ring on
 * `focus-within`; the input inside sets `focus-visible:outline-none` so exactly
 * one ring shows (D-30). Disabled dims through the opacity token.
 */
export function SearchField({ label, inputRef, className, disabled, ...rest }: SearchFieldProps) {
  return (
    <label
      className={cx(
        "box-border flex h-mtb-field items-center gap-2.5 rounded-mtb-lg border border-mtb-line-2 bg-mtb-surface px-3.5 text-mtb-ink-3 focus-within:shadow-mtb-focus mtb-short:h-mtb-field-short",
        disabled && "cursor-not-allowed opacity-mtb-disabled",
        className,
      )}
    >
      <SearchIcon size={18} className="shrink-0" />
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        disabled={disabled}
        className="min-w-0 flex-1 border-0 bg-transparent font-mtb text-mtb-body text-mtb-ink placeholder:text-mtb-ink-3 focus-visible:outline-none"
        {...rest}
      />
    </label>
  )
}
