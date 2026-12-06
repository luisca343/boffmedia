import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Icon } from "./icon"

function pagerItems(page: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const lo = Math.max(2, page - 1)
  const hi = Math.min(total - 1, page + 1)
  const out: (number | "…")[] = [1]
  if (lo > 2) out.push("…")
  for (let i = lo; i <= hi; i++) out.push(i)
  if (hi < total - 1) out.push("…")
  out.push(total)
  return out
}

const BTN = cn(
  "inline-grid place-items-center min-w-control-sm h-control-sm px-[0.375rem] cursor-pointer",
  "font-mono text-12 font-semibold leading-none text-txt-muted bg-panel border border-solid border-line-2",
  "transition-[color,border-color,background] duration-fast ease-std",
  "disabled:opacity-disabled disabled:cursor-not-allowed",
  "focus-ring",
)

export interface PaginationProps {
  /** Index of the current page, 1-based. */
  current: number
  total: number
  onChange?: (page: number) => void
  "aria-label"?: string
  className?: string
}

export function Pagination({ current, total, onChange, "aria-label": accName, className }: PaginationProps) {
  const t = useT()
  const resolvedAriaLabel = accName ?? t("pagination")
  const go = (p: number) => onChange?.(Math.min(total, Math.max(1, p)))
  return (
    <nav aria-label={resolvedAriaLabel} className={cn("inline-flex items-center gap-1", className)}>
      <button type="button" className={BTN} disabled={current <= 1} aria-label={t("previousPage")} onClick={() => go(current - 1)}>
        <Icon name="back" size={14} />
      </button>
      {pagerItems(current, total).map((p, i) =>
        p === "…" ? (
          <span key={"e" + i} aria-hidden="true" className="font-mono text-12 font-semibold leading-none text-txt-dim px-1">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === current ? "page" : undefined}
            onClick={() => go(p)}
            className={cn(
              BTN,
              p === current
                // Square like every other item in the strip: the current page is
                // marked by colour and aria-current, not by a different shape.
                ? "bg-accent border-accent text-accent-ink focus-inset [--focus-line:var(--naranja-ink)]"
                : "hover:enabled:text-txt hover:enabled:bg-panel-2",
            )}
          >
            {String(p).padStart(2, "0")}
          </button>
        ),
      )}
      <button type="button" className={BTN} disabled={current >= total} aria-label={t("nextPage")} onClick={() => go(current + 1)}>
        <Icon name="arrow" size={14} />
      </button>
    </nav>
  )
}
