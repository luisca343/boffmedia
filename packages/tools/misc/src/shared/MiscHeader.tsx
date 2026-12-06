"use client"

import * as React from "react"
import { ToolHeader, cn } from "@boffmedia/ui"

/**
 * The compact bar for the document-flow misc tools (Sorteos, Steam gratis, Keys,
 * Biblioteca, Myrient). These pages render inside the shell's PADDED content
 * column, so the bar escapes that padding (`--pad-x`/`--pad-y` are owned by the
 * host shell; the 0 fallback keeps it inert where there is none) and keeps the
 * tool-bar gutter (the host owns `--tool-pad`; a tool never sets it).
 */
export function MiscHeader({
  title,
  sub,
  meta,
  actions,
  className,
}: {
  title: string
  sub?: React.ReactNode
  /** Plain muted counts; see `MetaCounts`. */
  meta?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn("mx-[calc(-1*var(--pad-x,0px))] mb-5 mt-[calc(-1*var(--pad-y,0px))]", className)}
    >
      <ToolHeader density="bar" sticky={false} title={title} description={sub} meta={meta} actions={actions} />
    </div>
  )
}

/** "12 jugadores · 3 rondas" as plain sentence-case text: the number is the only
 *  emphasis, there are no chips and no borders. Skips empty entries. */
export function MetaCounts({ items }: { items: Array<{ value: React.ReactNode; label?: string } | null | false | undefined> }) {
  const shown = items.filter(Boolean) as Array<{ value: React.ReactNode; label?: string }>
  if (shown.length === 0) return null
  return (
    <p className="m-0 flex min-w-0 flex-wrap items-center gap-x-2 text-13 text-txt-muted">
      {shown.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span aria-hidden="true">·</span>}
          <span className="whitespace-nowrap">
            <span className="font-semibold tabular-nums text-txt">{it.value}</span>
            {it.label ? ` ${it.label}` : ""}
          </span>
        </React.Fragment>
      ))}
    </p>
  )
}
