"use client"

import { useTranslations } from "next-intl"
import type { Chapter } from "../../_utils/chapters"
import { cx } from "../../_components/ui"

/**
 * "Capítulos": parsed from the description, so it only renders when the video
 * has at least two. The current chapter wears the accent border and says so.
 */
export function Chapters({
  chapters,
  currentIndex,
  onSeek,
}: {
  chapters: Chapter[]
  currentIndex: number
  onSeek: (seconds: number) => void
}) {
  const t = useTranslations("mewtube.watch")
  if (chapters.length === 0) return null
  return (
    <section aria-labelledby="mtb-chapters" className="flex flex-col gap-3">
      <h2 id="mtb-chapters" className="m-0 font-mtb-display text-mtb-h4 text-mtb-ink">
        {t("chapters")}
      </h2>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))]">
        {chapters.map((c, i) => {
          const current = i === currentIndex
          return (
            <button
              key={c.seconds}
              type="button"
              aria-current={current ? "true" : undefined}
              onClick={() => onSeek(c.seconds)}
              className={cx(
                "box-border flex h-[72px] flex-col justify-center gap-1 rounded-mtb-xl border px-4 text-left font-mtb text-mtb-body font-semibold text-mtb-ink transition-colors hover:border-mtb-outline-hover-line",
                current ? "border-mtb-accent bg-mtb-raised" : "border-mtb-line bg-mtb-surface",
              )}
            >
              <span className={cx("text-mtb-small tabular-nums", current ? "text-mtb-accent-text" : "text-mtb-ink-3")}>
                {current ? t("chapterNow", { time: c.time }) : c.time}
              </span>
              <span className="line-clamp-1">{c.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
