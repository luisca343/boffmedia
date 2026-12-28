"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"

/** What the downloader and the library share: a series cover and the two panes. */

/** Cover of a series, or a book glyph when it has none or it fails to load. */
export function MgCover({ src, size = 16 }: { src?: string | null; size?: number }) {
  const [broken, setBroken] = React.useState(false)
  if (!src || broken) return <Icon name="book" size={size} aria-hidden />
  return <img src={src} alt="" className="size-full object-cover" loading="lazy" onError={() => setBroken(true)} />
}

/**
 * A list of series and the one that is open. Below 1360px there is room for one
 * column: the list, or what you opened, as in Packs.
 */
export function MgPanes({
  list,
  listLabel,
  detailOpen,
  children,
}: {
  /** Leave out to give the whole width to the detail. */
  list?: React.ReactNode
  listLabel: string
  detailOpen: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "grid min-h-0 min-w-0 flex-1 [grid-template-rows:minmax(0,1fr)]",
        list
          ? "[grid-template-columns:18.75rem_minmax(0,1fr)] max-[1360px]:[grid-template-columns:minmax(0,1fr)]"
          : "[grid-template-columns:minmax(0,1fr)]",
      )}
    >
      {list && (
        <section
          aria-label={listLabel}
          className={cn(
            "flex min-h-0 min-w-0 flex-col border-r border-solid border-line max-[1360px]:border-r-0",
            detailOpen && "max-[1360px]:hidden",
          )}
        >
          {list}
        </section>
      )}
      <div
        className={cn(
          "bm-scroll min-h-0 min-w-0 overflow-y-auto px-7 py-5 max-md:px-4 max-md:py-3",
          list && !detailOpen && "max-[1360px]:hidden",
        )}
      >
        {children}
      </div>
    </div>
  )
}

/** The open series: its name, one line of facts and what can be done with it. */
export function MgSeriesHead({
  title,
  meta,
  actions,
}: {
  title: string
  meta?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex items-start gap-x-4">
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-24 font-bold normal-case not-italic leading-tight text-txt [overflow-wrap:anywhere]">{title}</h3>
        {meta && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-14 leading-snug text-txt-muted">
            {meta}
          </div>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-0.5">{actions}</div>}
    </div>
  )
}
