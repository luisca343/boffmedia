import * as React from "react"
import { cn } from "../cn"
import { LeadBar, RadioMark } from "./marks"
import { useRoving } from "./roving"

export interface RadioOption {
  value: string
  label: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
}

export interface RadioGroupProps {
  value?: string
  onChange?: (value: string) => void
  options?: RadioOption[]
  "aria-label"?: string
  className?: string
}

/** Single choice from a short list.
 *
 *  Rows are unboxed: a bordered card per option made the list read as a stack of
 *  cards and cost 61px a row, most of it chrome for options the reader has
 *  already rejected. Only the CHOSEN row is painted — accent bar, panel-2 fill,
 *  filled diamond — so the selection is what carries the ink. */
export function RadioGroup({ value, onChange, options = [], "aria-label": ariaName, className }: RadioGroupProps) {
  const roving = useRoving(
    options.length,
    (i) => options[i]?.value === value,
    (i) => !!options[i]?.disabled,
  )
  const pick = (i: number) => {
    const o = options[i]
    if (o && !o.disabled) onChange?.(o.value)
  }

  return (
    <div role="radiogroup" aria-label={ariaName} className={cn("grid", className)}>
      {options.map((o, i) => {
        const on = value === o.value
        return (
          <button
            key={o.value}
            ref={roving.setRef(i)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={roving.tabIndex(i)}
            disabled={o.disabled}
            onClick={() => pick(i)}
            onKeyDown={(e) => roving.onKeyDown(e, i, pick)}
            className={cn(
              // The leading padding is constant (11px + the 4px bar's width), so
              // choosing a row cannot shift its text.
              "group relative flex w-full items-start gap-[0.625rem] py-[0.5rem] pr-3 pl-[0.9375rem] text-left cursor-pointer",
              "border-0 bg-transparent",
              "transition-[background] duration-fast ease-std",
              "disabled:opacity-disabled disabled:cursor-not-allowed",
              // A ring, not an outline: these rows sit flush against each other,
              // so an offset outline would overlap its neighbours.
              // The inset line is what makes focus visible on the CHECKED row, which
              // already wears the fill — and roving focus lands there first.
              "focus-inset focus-visible:bg-panel-2",
              on ? "bg-panel-2" : "hover:enabled:bg-panel-2",
            )}
          >
            {on && <LeadBar />}
            <RadioMark
              checked={on}
              // `group-[&:enabled:hover]`, not `group-hover:enabled`: the
              // latter compiles to `:enabled` on this span, which is not a
              // form control, so it would never match.
              className={cn(
                "mt-[0.25rem] transition-[border-color] duration-fast ease-std",
                !on && "group-[&:enabled:hover]:border-line-dim",
              )}
            />
            <span className="grid gap-[2px] min-w-0">
              <b
                className={cn(
                  "font-display text-13 font-bold leading-[1.15] tracking-text uppercase",
                  "transition-[color] duration-fast ease-std",
                  on ? "text-txt" : "text-txt-muted group-[&:enabled:hover]:text-txt",
                )}
              >
                {o.label}
              </b>
              {o.description && <small className="font-body text-12 leading-[1.35] text-txt-dim">{o.description}</small>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
