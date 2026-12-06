"use client"

import * as React from "react"
import { cn, Icon, type IconName } from "@boffmedia/ui"
import { MewButton } from "../mew-kit"

// Mewgenics-specific controls: search, select, chip filter group, and empty state.
// Paper-textured, wobbly borders, hard shadows, hand fonts. Prefix mew-.

export function MewSelect({
  value,
  onChange,
  options,
  disabled,
  "aria-label": ariaLabel,
  label,
  className,
}: {
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  disabled?: boolean
  "aria-label"?: string
  /** Visible name drawn in a cell at the left edge of the same paper frame (filter bars). */
  label?: string
  className?: string
}) {
  const selectId = React.useId()
  return (
    <div
      className={cn(
        "mew-select-wrap relative",
        label
          ? "flex w-full items-stretch overflow-hidden border-2 border-solid border-[color:var(--mwp-ink)] bg-[color:var(--mwp-paper)] shadow-[0_3px_0_var(--mwp-shadow-sm)] [border-radius:var(--wob-sm)] transition-[box-shadow,border-color] duration-150 focus-within:border-[color:var(--mwp-red)] focus-within:shadow-[0_3px_0_var(--mwp-shadow-sm),0_0_0_2px_color-mix(in_srgb,var(--mwp-red)_35%,transparent)] has-[:disabled]:cursor-not-allowed"
          : "inline-block w-full",
        className,
      )}
    >
      {label ? (
        <label
          htmlFor={selectId}
          className="flex shrink-0 items-center whitespace-nowrap border-0 border-r-2 border-solid border-[color:var(--mwp-ink)] bg-[color:var(--mwp-paper-2)] px-3 text-12/none font-bold uppercase tracking-display text-[color:var(--mwp-ink)] [font-family:var(--mwf-disp)] has-[+select:disabled]:opacity-disabled"
        >
          {label}
        </label>
      ) : null}
      <select
        id={label ? selectId : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label={label ? undefined : ariaLabel}
        className={cn(
          "mew-select disabled:cursor-not-allowed disabled:opacity-disabled",
          label && "min-w-[7rem] flex-1 !border-0 !shadow-none !rounded-none !bg-transparent",
        )}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <Icon
        name="chevronDown"
        size={16}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--mwp-ink)]"
      />
    </div>
  )
}

export function MewChips({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const currentIndex = options.findIndex((opt) => opt.value === value)
    let nextIndex = currentIndex

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault()
      nextIndex = (currentIndex + 1) % options.length
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault()
      nextIndex = (currentIndex - 1 + options.length) % options.length
    } else if (e.key === "Home") {
      e.preventDefault()
      nextIndex = 0
    } else if (e.key === "End") {
      e.preventDefault()
      nextIndex = options.length - 1
    }

    if (nextIndex !== currentIndex) {
      onChange(options[nextIndex].value)
      const buttons = containerRef.current?.querySelectorAll("button[role='radio']")
      if (buttons?.[nextIndex]) {
        (buttons[nextIndex] as HTMLButtonElement).focus()
      }
    }
  }

  return (
    <fieldset className="border-0 p-0 m-0">
      <legend className="text-12/none uppercase tracking-display font-bold text-[color:var(--mwp-ink-soft)] [font-family:var(--mwf-disp)] mb-1.5">
        {label}
      </legend>
      <div ref={containerRef} role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={value === opt.value}
            tabIndex={value === opt.value ? 0 : -1}
            onClick={() => onChange(opt.value)}
            onKeyDown={handleKeyDown}
            className={cn(
              "mew-filter-chip",
              value === opt.value && "mew-filter-chip--selected",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function MewEmpty({
  icon = "search",
  title,
  lead,
  action,
}: {
  icon?: IconName
  title: string
  lead: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 px-4">
      <div className="grid h-16 w-16 place-items-center border-2 border-solid border-[color:var(--mwp-nline)] bg-[color:var(--mwp-paper-2)] text-[color:var(--mwp-ink-soft)] [border-radius:var(--wob-b)]">
        <Icon name={icon} size={28} />
      </div>
      <h3 className="text-center text-18/[1.2] font-bold text-[color:var(--mwp-ink)] [font-family:var(--mwf-disp)]">
        {title}
      </h3>
      <p className="text-center text-13/[1.5] font-medium text-[color:var(--mwp-ink-soft)] [font-family:var(--mwf-hand)] max-w-xs">
        {lead}
      </p>
      {action && (
        <MewButton
          onClick={action.onClick}
          className="mew-button--compact mt-2"
        >
          {action.label}
        </MewButton>
      )}
    </div>
  )
}
