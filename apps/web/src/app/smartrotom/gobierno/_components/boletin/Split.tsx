import type { ReactNode } from "react"
import { Button, cx } from "./controls"

/**
 * List + detail. Side by side from the desktop down to the in-game window (the kit narrows the list
 * pane, so two panes is the most you ever see); at phone width (`gbq-phone`) only one shows, and
 * `open` picks the detail, whose `BackButton` returns to the list.
 */
export function Split({
  open,
  listLabel,
  header,
  list,
  detail,
}: {
  open: boolean
  listLabel: string
  header: ReactNode
  list: ReactNode
  detail: ReactNode
}) {
  return (
    <div className={cx("split", open && "open")}>
      <section className="lst" aria-label={listLabel}>
        <div className="hd">{header}</div>
        <div className="rows scroll">{list}</div>
      </section>
      {detail}
    </div>
  )
}

/** The detail pane: scrolling body plus an optional action bar pinned under it. */
export function DetailPane({ children, bar }: { children: ReactNode; bar?: ReactNode }) {
  return (
    <main className="det">
      <div className="bd scroll">{children}</div>
      {bar && <div className="bar">{bar}</div>}
    </main>
  )
}

/** «Atrás»: only visible at phone width, where the detail replaces the list. */
export function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button size="sm" icon="back" className="back" onClick={onClick}>
      {label}
    </Button>
  )
}
