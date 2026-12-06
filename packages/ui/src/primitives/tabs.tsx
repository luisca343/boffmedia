import * as React from "react"
import { cn } from "../cn"

export interface TabItem {
  value: string
  label: React.ReactNode
  count?: number
}

export interface TabsProps {
  tabs: TabItem[]
  value: string
  onChange: (value: string) => void
  /** Names the tab strip for assistive tech, e.g. the tool's views. */
  "aria-label"?: string
  className?: string
}

/**
 * WAI-ARIA tabs with a roving tabindex: only the selected tab is in the Tab
 * order; ArrowLeft/ArrowRight (wrapping), Home and End move and select.
 */
export function Tabs({ tabs, value, onChange, "aria-label": accName, className }: TabsProps) {
  const listRef = React.useRef<HTMLDivElement>(null)

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.value === value)
    let next = -1
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].value)
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={accName}
      onKeyDown={onKeyDown}
      className={cn("flex gap-1 border-b border-solid border-line", className)}
    >
      {tabs.map((t, i) => {
        const on = t.value === value
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={on}
            // No match (value outside the list) keeps the first tab reachable.
            tabIndex={on || (i === 0 && !tabs.some((x) => x.value === value)) ? 0 : -1}
            onClick={() => onChange(t.value)}
            className={cn(
              "font-display text-14 font-bold leading-none uppercase tracking-caps",
              "pt-3 px-[1.125rem] pb-[0.6875rem] border-b-[3px] border-solid -mb-px transition-[color,border-color] duration-fast ease-std",
              "focus-ring",
              on ? "text-txt border-accent" : "text-txt-muted border-transparent hover:text-txt",
            )}
          >
            {t.label}
            {t.count != null && (
              <span className={cn("font-mono text-10 font-semibold leading-none ml-[0.4375rem]", on ? "text-accent" : "text-txt-dim")}>
                {t.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
