"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { Input, type InputSize } from "./ui"

export type ComboStatus = "ready" | "loading" | "error"

type Props<T> = {
  /** Accessible name of the field and of its list. */
  label: string
  placeholder: string
  /** Matches for a query already trimmed; the caller memoises it (a new function re-runs the search). */
  search: (query: string) => T[]
  getKey: (item: T) => string
  renderOption: (item: T, state: { active: boolean }) => ReactNode
  onSelect: (item: T) => void
  /** `loading` and `error` replace the empty row once a query is long enough to search. */
  status?: ComboStatus
  onRetry?: () => void
  loadingText: string
  emptyText: string
  errorText: string
  retryLabel: string
  minChars?: number
  size?: InputSize
  icon?: ReactNode
  /** Where the list sits: the default flows under the field; a popover passes absolute positioning. */
  listClassName?: string
  listMaxHeight?: string
  /** A footer under the list (the palette's key hints and count). */
  /** `shown` is how many rows fit in the list's visible part right now (less than `count` while it scrolls). */
  footer?: (count: number, shown: number) => ReactNode
  /** Empty the field after a pick (a picker keeps listening); the palette closes instead. */
  clearOnSelect?: boolean
  inputRef?: (node: HTMLInputElement | null) => void
}

/**
 * The Pokédex search combobox (ARIA 1.2: the input owns focus, the options are reached with
 * aria-activedescendant). Arrows move, Enter picks, Esc empties the field first and only then lets the
 * key through, so a surrounding dialog closes on the second press. Shared by the band's palette and the
 * Tipos picker's «Elegir por Pokémon».
 */
export function DexCombobox<T>({
  label,
  placeholder,
  search,
  getKey,
  renderOption,
  onSelect,
  status = "ready",
  onRetry,
  loadingText,
  emptyText,
  errorText,
  retryLabel,
  minChars = 2,
  size = "md",
  icon,
  listClassName = "mt-2",
  listMaxHeight = "min(23.75rem,50vh)",
  footer,
  clearOnSelect = false,
  inputRef,
}: Props<T>) {
  const id = useId()
  const listId = `${id}-list`
  const optionId = (i: number) => `${id}-opt-${i}`
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)

  const list = useRef<HTMLDivElement>(null)
  const [fits, setFits] = useState<number | null>(null)
  const term = query.trim()
  const searching = term.length >= minChars
  const results = useMemo(() => (searching ? search(term) : []), [searching, search, term])
  const current = results[active]
  const showStatus = searching && results.length === 0

  // How many rows are fully inside the list's box (the box scrolls when the window is short).
  const measure = useCallback(() => {
    const box = list.current
    if (!box) return
    const bottom = box.getBoundingClientRect().bottom + 1
    const rows = Array.from(box.querySelectorAll<HTMLElement>('[role="option"]'))
    setFits(rows.filter((r) => r.getBoundingClientRect().bottom <= bottom && r.getBoundingClientRect().top >= box.getBoundingClientRect().top - 1).length)
  }, [])
  useEffect(() => {
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [measure, results])

  const pick = (item: T) => {
    onSelect(item)
    if (clearOnSelect) {
      setQuery("")
      setActive(0)
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (current) pick(current)
    } else if (e.key === "Escape" && query) {
      e.preventDefault()
      e.stopPropagation()
      setQuery("")
      setActive(0)
    }
  }

  return (
    <>
      <Input
        ref={inputRef}
        type="search"
        size={size}
        icon={icon}
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        aria-label={label}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-activedescendant={current ? optionId(active) : undefined}
      />
      {results.length > 0 && (
        <>
          <div ref={list} onScroll={measure} id={listId} role="listbox" aria-label={label} style={{ maxHeight: listMaxHeight }} className={`overflow-y-auto ${listClassName}`}>
            {results.map((item, i) => (
              <div
                key={getKey(item)}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                ref={(el) => {
                  if (el && i === active) el.scrollIntoView({ block: "nearest" })
                }}
                className={`flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-left ${
                  i === active ? "bg-pk-gr-3 shadow-[inset_3px_0_0_rgb(var(--pk-p-400))]" : "hover:bg-pk-gr-3"
                }`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(item)
                }}
              >
                {renderOption(item, { active: i === active })}
              </div>
            ))}
          </div>
          {footer?.(results.length, fits === null ? results.length : Math.max(fits, 1))}
        </>
      )}
      {showStatus && (
        <div id={listId} className={`rounded-lg px-2.5 py-2 text-sm text-pk-tx-2 ${listClassName}`} role={status === "error" ? "alert" : "status"}>
          {status === "loading" ? (
            loadingText
          ) : status === "error" ? (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {errorText}
              {onRetry && (
                <button type="button" onClick={onRetry} className="rounded font-semibold text-pk-tx-1 underline underline-offset-4">
                  {retryLabel}
                </button>
              )}
            </span>
          ) : (
            emptyText
          )}
        </div>
      )}
    </>
  )
}
