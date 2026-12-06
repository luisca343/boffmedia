"use client"

// DESK. The controls lie on the walnut, under the book.

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, NavButton } from "./ui"

/**
 * The nav pill and the scrubber. One scrubber segment per leaf: lit once visited, struck
 * gold on the current one — a physical read of how far into the document you are.
 */
export function Controls({
  page,
  total,
  visited,
  onPrev,
  onNext,
  onFlip,
}: {
  page: number
  total: number
  visited: Set<number>
  onPrev: () => void
  onNext: () => void
  onFlip: (page: number) => void
}) {
  const t = useTranslations("pasaporte")
  const last = Math.max(0, total - 1)

  return (
    <footer className="z-40 flex flex-wrap items-center justify-center gap-3.5 px-4 py-3.5">
      <div className="flex items-center gap-1 rounded-full border border-ps-gild/18 bg-ps-desk-lo/50 p-[0.3125rem]">
        <NavButton aria-label={t("controls.prevPage")} onClick={onPrev} disabled={page <= 0}>
          <Icon name="chevL" className="h-[1.1875rem] w-[1.1875rem]" />
        </NavButton>

        <p className="ps-num min-w-[5.75rem] text-center font-ps-mono text-[0.75rem] tracking-[.08em] text-ps-chrome-muted">
          <b className="font-bold text-ps-gild-hi">{String(page).padStart(2, "0")}</b> /{" "}
          {String(last).padStart(2, "0")}
        </p>

        <NavButton aria-label={t("controls.nextPage")} onClick={onNext} disabled={page >= last}>
          <Icon name="chevR" className="h-[1.1875rem] w-[1.1875rem]" />
        </NavButton>
      </div>

      <div className="flex items-center">
        {Array.from({ length: total }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={t("controls.goToPage", { n: i })}
            aria-current={i === page ? "page" : undefined}
            onClick={() => onFlip(i)}
            className="group/dot flex h-6 items-center px-0.5"
          >
            <span
              aria-hidden="true"
              className={cn(
                "block h-1 w-[1.375rem] rounded-sm transition-colors duration-200 motion-reduce:transition-none",
                i === page
                  ? "bg-ps-gild shadow-[0_0_8px_rgb(var(--ps-gild)/.55)]"
                  : visited.has(i)
                    ? "bg-ps-gild-lo"
                    : "bg-ps-desk-hi",
              )}
            />
          </button>
        ))}
      </div>
    </footer>
  )
}
