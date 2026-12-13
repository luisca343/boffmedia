"use client"

import type { CSSProperties, KeyboardEvent, ReactNode } from "react"
import { cx } from "./controls"
import { Tag, type Tone } from "./marks"

/**
 * The list of rows in a list pane. Up/Down (and Home/End) move focus from row to row, so a long list
 * is walkable from the keyboard without tabbing through every row.
 */
export function Rows({ label, children }: { label: string; children: ReactNode }) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"]
    if (!keys.includes(e.key)) return
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button.row"))
    if (rows.length === 0) return
    const at = rows.indexOf(document.activeElement as HTMLElement)
    const to =
      e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : e.key === "ArrowDown" ? Math.min(rows.length - 1, at + 1) : Math.max(0, at < 0 ? 0 : at - 1)
    e.preventDefault()
    rows[to]?.focus()
  }
  return (
    <div role="group" aria-label={label} onKeyDown={onKeyDown}>
      {children}
    </div>
  )
}

/** One case/notice row: code + kind, title + meta, status tag + waiting time. */
export function Row({
  id,
  kind,
  title,
  meta,
  status,
  tone,
  wait,
  ink,
  current,
  onClick,
}: {
  id: string
  kind: string
  title: string
  meta?: string
  status: string
  tone: Tone
  wait?: string
  /** Colour for the code (a department ink). */
  ink?: string
  current?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="row" aria-current={current ? "true" : undefined} onClick={onClick}>
      <span>
        <span className="id" style={ink ? { color: ink } : undefined}>
          {id}
        </span>
        <span className="k">{kind}</span>
      </span>
      <span>
        <span className="t">{title}</span>
        {meta && <span className="s">{meta}</span>}
      </span>
      <span className="r">
        <Tag tone={tone}>{status}</Tag>
        {wait && <span className="w">{wait}</span>}
      </span>
    </button>
  )
}

/** Header line of a div-grid table; `columns` is a CSS grid-template-columns value shared with its lines. */
export function GridHead({ columns, children }: { columns: string; children: ReactNode }) {
  return (
    <div className="thead" style={{ gridTemplateColumns: columns }} role="row">
      {children}
    </div>
  )
}

/** One data line of a div-grid table. Pass `onClick` to make the whole line a button. */
export function GridLine({
  columns,
  children,
  onClick,
  className,
  style,
}: {
  columns: string
  children: ReactNode
  onClick?: () => void
  className?: string
  style?: CSSProperties
}) {
  const s = { gridTemplateColumns: columns, ...style }
  return onClick ? (
    <button type="button" className={cx("line", className)} style={{ width: "100%", ...s }} onClick={onClick}>
      {children}
    </button>
  ) : (
    <div className={cx("line", className)} style={s} role="row">
      {children}
    </div>
  )
}
