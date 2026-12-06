import * as React from "react"
import { cn } from "../cn"
import { ariaSort, SortGlyph, TABLE_HEAD_RULE, TABLE_SORT_BUTTON, TABLE_SORTED, TABLE_TH } from "../primitives"

export interface DkColumn {
  key: string
  label?: React.ReactNode
  w?: number | string
  align?: "left" | "right" | "center"
  sortable?: boolean
  /** Extra classes for the header cell (the body cells carry their own, e.g. to hide a column on phones). */
  className?: string
}

export interface DkTableProps {
  columns: DkColumn[]
  children: React.ReactNode
  sortKey?: string
  sortDir?: "asc" | "desc"
  onSort?: (key: string) => void
  minWidth?: string
  /** Dense body: 6px/4px cell padding at 12px, and `<th scope="row">` cells in the body
   *  drawn as row headers (left aligned, muted, semibold). Off by default. */
  compact?: boolean
  "aria-label"?: string
  className?: string
}

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" }

// `.dk-table` td/th chrome, replicated via child selectors so callers write
// plain <tr>/<td>. Add `mono` to a <td> for the mono cell treatment and
// `is-click` to a <tr> for the clickable-row hover.
const TABLE_CHROME = cn(
  "w-full border-collapse",
  "[&_td]:border-b [&_td]:border-solid [&_td]:border-[color-mix(in_srgb,var(--line)_60%,transparent)] [&_td]:px-3 [&_td]:py-[0.5625rem] [&_td]:align-middle [&_td]:font-body [&_td]:text-13 [&_td]:font-medium [&_td]:leading-[1.35]",
  "[&_tbody_tr:last-child>td]:border-b-0",
  "[&_td.mono]:font-mono [&_td.mono]:text-12 [&_td.mono]:font-semibold",
  "[&_tr.is-click]:cursor-pointer [&_tr.is-click]:transition-colors [&_tr.is-click:hover]:bg-panel-2",
)

// Applied after TABLE_CHROME, so cn() swaps the td padding and size instead of
// stacking two of them. The row-header (`tbody th`) rules belong to it.
const TABLE_COMPACT = cn(
  "[&_td]:px-1.5 [&_td]:py-1 [&_td]:text-12",
  "[&_tbody_th]:border-b [&_tbody_th]:border-solid [&_tbody_th]:border-[color-mix(in_srgb,var(--line)_60%,transparent)] [&_tbody_th]:px-2 [&_tbody_th]:py-1 [&_tbody_th]:text-left [&_tbody_th]:align-middle [&_tbody_th]:whitespace-nowrap [&_tbody_th]:font-body [&_tbody_th]:text-12 [&_tbody_th]:font-semibold [&_tbody_th]:text-txt-muted",
  "[&_tbody_tr:last-child>th]:border-b-0",
)

export function DkTable({ columns, children, sortKey, sortDir, onSort, minWidth, compact, "aria-label": ariaLabel, className }: DkTableProps) {
  return (
    <div className={cn("overflow-auto border border-solid border-line bg-panel", className)}>
      <table style={{ minWidth }} aria-label={ariaLabel} className={compact ? cn(TABLE_CHROME, TABLE_COMPACT) : TABLE_CHROME}>
        <thead>
          <tr>
            {columns.map((c) => {
              const on = sortKey === c.key
              return (
                <th
                  key={c.key}
                  scope="col"
                  style={{ width: c.w }}
                  aria-sort={c.sortable ? ariaSort(on, sortDir === "asc" ? 1 : -1) : undefined}
                  className={cn(TABLE_TH, TABLE_HEAD_RULE, "sticky top-0 z-local-2 whitespace-nowrap bg-panel pt-2.5", ALIGN[c.align ?? "left"], c.className)}
                >
                  {c.sortable && onSort ? (
                    <button type="button" onClick={() => onSort(c.key)} className={cn(TABLE_SORT_BUTTON, "cursor-pointer border-0 bg-transparent p-0", on && TABLE_SORTED)}>
                      {c.label}
                      <SortGlyph sorted={on} dir={sortDir === "asc" ? 1 : -1} />
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  )
}
