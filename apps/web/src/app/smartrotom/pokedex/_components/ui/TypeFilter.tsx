"use client"

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { ChevronDownIcon } from "@boffmedia/ui"
import { ALL_TYPES } from "../../_utils/typeColors"
import { TypeChip } from "./TypeChip"

// The Pokédex type filter: a trigger that shows the current type as its badge, and a
// listbox of type badges. Replaces native <select>s, whose option list the OS paints
// (white on white in dark mode) and which can only show a type as plain text.
// Keyboard: arrows move in the 3-column grid, Home/End, Enter/Space pick, Escape closes
// and returns focus to the trigger. Picking the selected type again clears it.

const COLS = 3
const TRIGGER_SIZE = { sm: "h-8", md: "h-9", lg: "h-11" } as const

export function TypeFilter({
  value,
  onChange,
  label,
  anyLabel,
  types = ALL_TYPES,
  align = "start",
  size = "md",
  disabled = false,
  className,
}: {
  /** Lower-case type key, or null for "any type". */
  value: string | null
  onChange: (type: string | null) => void
  /** Accessible name for the trigger and the list ("Tipo"). */
  label: string
  /** The clear option, also the trigger text when nothing is picked ("Cualquier tipo"). */
  anyLabel: string
  /** The types worth offering, e.g. only those present in a table. Defaults to all 18. */
  types?: readonly string[]
  /** Which trigger edge the list lines up with; "end" for triggers at the right of a toolbar. */
  align?: "start" | "end"
  /** Trigger height: sm 32, md 36, lg 44. */
  size?: "sm" | "md" | "lg"
  disabled?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<(HTMLDivElement | null)[]>([])
  const listId = useId()

  // Index 0 is "any type"; types follow from 1.
  const options: (string | null)[] = [null, ...types]
  const selectedIndex = Math.max(0, options.indexOf(value))

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }
  const pick = (type: string | null) => {
    onChange(type === value ? null : type)
    close(true)
  }

  useEffect(() => {
    if (!open) return
    optionRefs.current[active]?.focus()
  }, [open, active])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener("pointerdown", onDown)
    return () => document.removeEventListener("pointerdown", onDown)
  }, [open])

  const openList = () => {
    setActive(selectedIndex)
    setOpen(true)
  }

  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      openList()
    }
  }

  const onListKey = (e: KeyboardEvent) => {
    const last = options.length - 1
    // "Any" fills the first row, so vertical moves out of it land on the first type column.
    const move = (to: number) => {
      e.preventDefault()
      setActive(Math.min(last, Math.max(0, to)))
    }
    switch (e.key) {
      case "ArrowRight":
        return move(active + 1)
      case "ArrowLeft":
        return move(active - 1)
      case "ArrowDown":
        return move(active === 0 ? 1 : active + COLS)
      case "ArrowUp":
        return move(active <= COLS ? 0 : active - COLS)
      case "Home":
        return move(0)
      case "End":
        return move(last)
      case "Enter":
      case " ":
        e.preventDefault()
        return pick(options[active])
      case "Escape":
        e.preventDefault()
        return close(true)
      case "Tab":
        return close(false)
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className ?? ""}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={value ? undefined : label}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onTriggerKey}
        className={`flex ${TRIGGER_SIZE[size]} items-center gap-2 rounded-lg pl-2 pr-2 text-[0.8125rem] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${
          value || open
            ? "bg-white/[0.05] text-pk-surface-50 shadow-[inset_0_0_0_1px_var(--pk-accent-ui,#fb923c)]"
            : "bg-white/[0.03] text-pk-surface-300 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] hover:text-pk-surface-50"
        }`}
      >
        {value ? (
          <>
            <span className="sr-only">{label}: </span>
            <TypeChip type={value} size="sm" />
          </>
        ) : (
          <span className="pl-1">{anyLabel}</span>
        )}
        <ChevronDownIcon aria-hidden="true" className={`h-4 w-4 text-pk-surface-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          onKeyDown={onListKey}
          className={`absolute top-[calc(100%+6px)] z-30 grid w-[17.5rem] grid-cols-3 gap-1 rounded-xl bg-pk-surface-900 p-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.09),0_14px_32px_rgba(0,0,0,.5)] ${
            align === "end" ? "right-0" : "left-0"
          }`}
        >
          {options.map((type, i) => {
            const selected = type === value
            return (
              <div
                key={type ?? "any"}
                ref={(el) => {
                  optionRefs.current[i] = el
                }}
                role="option"
                aria-selected={selected}
                tabIndex={i === active ? 0 : -1}
                onClick={() => pick(type)}
                onMouseMove={() => i !== active && setActive(i)}
                className={`flex h-8 cursor-pointer items-center rounded-md px-1.5 transition-colors focus-visible:bg-white/[0.08] focus-visible:-outline-offset-2 ${
                  type === null ? "col-span-3 text-[0.8125rem] text-pk-surface-200" : ""
                } ${selected ? "bg-white/[0.06] shadow-[inset_0_0_0_1px_var(--pk-accent-ui,#fb923c)]" : "hover:bg-white/[0.05]"}`}
              >
                {type === null ? <span className="px-1">{anyLabel}</span> : <TypeChip type={type} size="sm" />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
