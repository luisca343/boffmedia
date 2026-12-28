"use client"

import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { CAPTION } from "./caption"
import { Icon } from "./icon"

export type SortDir = 1 | -1
export interface SortState {
  key: string
  dir: SortDir
}

export interface TableColumn {
  key: string
  label: React.ReactNode
  /** Right-aligned mono figures. Shorthand for `align: "right"` plus the
   *  numeric type treatment. */
  numeric?: boolean
  align?: "left" | "center" | "right"
  /** Any CSS width — `"64px"`, `"12ch"`, `"20%"`. Unset columns share the rest. */
  width?: string
  /** Extra classes on this column's cells (not the header). */
  className?: string
  /** Visually hidden header text, for an actions column. */
  srOnly?: boolean
  /** Header becomes a sort control. Requires `onSortChange`; the caller keeps
   *  owning the order, so the kit never touches the data. */
  sortable?: boolean
  /** Role of this column in the two-line row shown below `foldBelow`.
   *  title / value / meta / status place the cell; `hide` drops it from the
   *  folded list only. The fold is opt-in by data: a table folds only when at
   *  least one column carries a hint, and an unhinted column among hinted ones
   *  is meta. A table with no hints stays a table (scrolling sideways) at
   *  every width. */
  fold?: "title" | "value" | "meta" | "status" | "hide"
}

export interface TableProps {
  columns: TableColumn[]
  rows: Record<string, React.ReactNode>[]
  /** Tighter cells (h-10) and smaller type, sized so a 32px control — an
   *  `sm` Input, Select or Button — sits in a cell without stretching the row.
   *  The default is a reading table; this is a working one. */
  dense?: boolean
  /** Row key. Defaults to the index, which is fine for static rows and wrong
   *  for rows that reorder — pass the record's id then. */
  rowKey?: (row: Record<string, React.ReactNode>, index: number) => React.Key
  /** Marks the row open in a detail pane: raised, with the accent rule. */
  isCurrent?: (row: Record<string, React.ReactNode>, index: number) => boolean
  /** Controlled sort. The table draws the affordance and reports intent; it
   *  does NOT reorder `rows` — sorting a column may mean comparing something
   *  other than the rendered node, which only the caller knows. */
  sort?: SortState | null
  /** Cycles asc → desc → unsorted, matching what the header arrow shows. */
  onSortChange?: (next: SortState | null) => void
  /** Breakpoint under which a table with `fold` hints folds into two-line
   *  rows. Default `sm`; `false` keeps the table and its horizontal scroll at
   *  every width. Without hints nothing folds, whatever this says. */
  foldBelow?: "sm" | "md" | "lg" | false
  className?: string
}

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" }

/** The header cycle: ascending, then descending, then unsorted. */
export function nextSort(current: SortState | null | undefined, key: string): SortState | null {
  if (!current || current.key !== key) return { key, dir: 1 }
  return current.dir === 1 ? { key, dir: -1 } : null
}

/** Recipe constants shared with the datakit table (same chassis, one source). */
export const TABLE_HEAD_RULE = "border-b-2 border-solid border-line-2"
export const TABLE_TH = cn(CAPTION, "px-[0.875rem] pb-2.5 pt-0 font-semibold text-txt-muted")
export const TABLE_SORT_BUTTON =
  "focus-ring inline-flex min-h-6 items-center gap-1.5 uppercase tracking-[inherit] transition-colors duration-fast ease-std hover:text-txt"
export const TABLE_SORTED = "text-accent-bright"
export const TABLE_NUM = "text-right font-mono text-14 font-semibold tabular-nums"

/** The current row: raised, with a 3px accent rule drawn inside so nothing shifts. */
const TABLE_CURRENT = "bg-panel-2 shadow-[inset_3px_0_0_var(--accent)]"

/** The aria-sort value for a header cell. */
export function ariaSort(sorted: boolean, dir: SortDir): "ascending" | "descending" | undefined {
  return sorted ? (dir === 1 ? "ascending" : "descending") : undefined
}

/** The sort chevron: dim when idle, accent when sorted. The icon points down, which reads as
 *  descending (largest first); ascending flips it to point up. */
export function SortGlyph({ sorted, dir }: { sorted: boolean; dir?: SortDir }) {
  return (
    <Icon
      name="chevron"
      size={13}
      className={cn(sorted ? "text-accent-bright" : "text-txt-dim", sorted && dir === 1 && "[transform:scaleY(-1)]")}
    />
  )
}

export function Table({ columns, rows, dense, rowKey, isCurrent, sort, onSortChange, foldBelow = "sm", className }: TableProps) {
  const alignOf = (c: TableColumn) => ALIGN[c.align ?? (c.numeric ? "right" : "left")]
  const keyOf = (r: Record<string, React.ReactNode>, i: number) => (rowKey ? rowKey(r, i) : i)

  const t = useT()

  // Fold roles come from the hints only; there is no guessing. No hints, no fold.
  const folds = Boolean(foldBelow) && columns.some((c) => c.fold)
  const titleCol = columns.find((c) => c.fold === "title")
  const valueCol = columns.find((c) => c.fold === "value")
  const roleOf = (c: TableColumn) =>
    c === titleCol ? "title" : c === valueCol ? "value" : c.fold === "hide" ? "hide" : c.fold === "status" ? "status" : "meta"
  const metaCols = columns.filter((c) => roleOf(c) === "meta")
  const statusCols = columns.filter((c) => roleOf(c) === "status")

  const sortCols = onSortChange ? columns.filter((c) => c.sortable) : []
  const hideTable = foldBelow === "lg" ? "max-lg:hidden" : foldBelow === "md" ? "max-md:hidden" : foldBelow === "sm" ? "max-sm:hidden" : ""
  const hideList = foldBelow === "lg" ? "lg:hidden" : foldBelow === "md" ? "md:hidden" : "sm:hidden"

  return (
    <>
      <div className={cn("w-full overflow-x-auto", folds && hideTable)}>
        <table className={cn("w-full border-collapse", !dense && "min-w-[26.25rem]", className)}>
          <thead>
            <tr className={TABLE_HEAD_RULE}>
              {columns.map((c) => {
                const sorted = sort?.key === c.key
                const canSort = c.sortable && onSortChange
                const label = c.srOnly ? <span className="sr-only">{c.label}</span> : c.label
                return (
                  <th
                    key={c.key}
                    scope="col"
                    style={c.width ? { width: c.width } : undefined}
                    aria-sort={ariaSort(Boolean(sorted), sort?.dir ?? 1)}
                    className={cn(TABLE_TH, alignOf(c))}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={() => onSortChange(nextSort(sort, c.key))}
                        className={cn(TABLE_SORT_BUTTON, sorted && TABLE_SORTED)}
                      >
                        {label}
                        <SortGlyph sorted={Boolean(sorted)} dir={sort?.dir} />
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={keyOf(r, i)}
                aria-current={isCurrent?.(r, i) || undefined}
                className={cn(
                  "border-b border-solid border-line transition-colors duration-fast ease-std last:border-b-0 hover:bg-panel-2",
                  isCurrent?.(r, i) && TABLE_CURRENT,
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      "px-[0.875rem] align-middle",
                      dense ? "h-10 text-14" : "h-12 text-15",
                      c.numeric && TABLE_NUM,
                      alignOf(c),
                      c.className,
                    )}
                  >
                    {r[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {folds && (
        <div className={hideList}>
          {sortCols.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-solid border-line px-[0.875rem] pb-3">
              <span className={cn(CAPTION, "text-txt-dim")}>{t("sortBy")}</span>
              {sortCols.map((c) => {
                const sorted = sort?.key === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    aria-pressed={sorted}
                    onClick={() => onSortChange!(nextSort(sort, c.key))}
                    className={cn(
                      CAPTION,
                      "focus-ring inline-flex min-h-6 items-center gap-1 border border-solid px-2 transition-colors duration-fast ease-std",
                      sorted ? "border-accent-line text-accent-bright" : "border-line text-txt-muted hover:text-txt",
                    )}
                  >
                    {c.label}
                    {sorted && (
                      <>
                        <Icon name="chevron" size={12} className={cn(sort!.dir === 1 && "[transform:scaleY(-1)]")} />
                        <span className="sr-only">{sort!.dir === 1 ? t("sortAscending") : t("sortDescending")}</span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          <ul className="m-0 w-full list-none p-0">
            {rows.map((r, i) => (
              <li
                key={keyOf(r, i)}
                aria-current={isCurrent?.(r, i) || undefined}
                className={cn(
                  "flex flex-col gap-1.5 border-b border-solid border-line px-[0.875rem] py-3 last:border-b-0",
                  isCurrent?.(r, i) && TABLE_CURRENT,
                )}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-15 font-semibold">{titleCol ? r[titleCol.key] : null}</span>
                  {valueCol && (
                    <span className={cn("shrink-0", TABLE_NUM)}>
                      <span className="sr-only">{valueCol.label}</span>
                      {r[valueCol.key]}
                    </span>
                  )}
                </div>
                {(metaCols.length > 0 || statusCols.length > 0) && (
                  <div className="flex items-center justify-between gap-3 text-13 text-txt-muted">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                      {metaCols.map((c) => (
                        <span key={c.key} className="inline-flex items-center gap-1.5">
                          <span className={cn(CAPTION, "text-txt-dim", c.srOnly && "sr-only")}>{c.label}</span>
                          <span className={c.numeric ? "font-mono tabular-nums" : undefined}>{r[c.key]}</span>
                        </span>
                      ))}
                    </span>
                    {statusCols.length > 0 && (
                      <span className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                        {statusCols.map((c) => (
                          <span key={c.key}>
                            <span className="sr-only">{c.label}</span>
                            {r[c.key]}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
