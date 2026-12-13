"use client"

import type { KeyboardEvent } from "react"

export interface TabItem {
  id: string
  label: string
}

/**
 * Page tabs. Arrow keys, Home and End move between them (one tab stop). Render the matching panel
 * as `<div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-${value}`}>`.
 */
export function Tabs({
  label,
  idBase,
  items,
  value,
  onChange,
}: {
  label: string
  idBase: string
  items: TabItem[]
  value: string
  onChange: (id: string) => void
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((t) => t.id === value)
    let next = -1
    if (e.key === "ArrowRight") next = (i + 1) % items.length
    else if (e.key === "ArrowLeft") next = (i - 1 + items.length) % items.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = items.length - 1
    if (next < 0) return
    e.preventDefault()
    onChange(items[next].id)
    requestAnimationFrame(() => document.getElementById(`${idBase}-${items[next].id}`)?.focus())
  }
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((t) => (
        <button
          key={t.id}
          id={`${idBase}-${t.id}`}
          type="button"
          role="tab"
          className="tab"
          aria-selected={t.id === value}
          aria-controls={`${idBase}-panel`}
          tabIndex={t.id === value ? 0 : -1}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
