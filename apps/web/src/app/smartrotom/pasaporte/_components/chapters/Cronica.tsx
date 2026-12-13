"use client"

// PAPER. The timeline: one entry per milestone, newest facts first as the book orders them.
// An entry that comes from an achievement is a button into its ficha; the arrival is plain.

import { useLocale, useTranslations } from "next-intl"
import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"
import type { Milestone } from "../../_types"
import { chapterInk } from "../../_utils/chapters"
import { timelineDate } from "../../_utils/dates"
import type { ChapterProps } from "../Leaf"
import { Icon } from "../ui"
import { LeafHead } from "./Indice"

export function Cronica({ leaf, book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const byId = new Map(book.milestones.map((m) => [m.id, m]))
  const items = (leaf.ids ?? []).map((id) => byId.get(id)).filter((m): m is Milestone => !!m)

  return (
    <>
      <LeafHead>{t("cronica.heading")}</LeafHead>
      <ol className="min-h-0 flex-1">
        {items.map((m, i) => {
          const date = timelineDate(m.date, locale)
          const showYear = i === 0 || timelineDate(items[i - 1].date, locale).year !== date.year
          const ink = chapterInk(m.accent)
          const circle: CSSProperties = {
            background: `rgb(${ink.accent} / ${m.big ? 0.2 : 0.12})`,
            color: `rgb(${ink.deep})`,
            borderColor: `rgb(${ink.accent})`,
          }
          const body = (
            <>
              <span
                aria-hidden="true"
                style={circle}
                className={cn(
                  "grid flex-none place-items-center rounded-full border-2",
                  m.big ? "h-10 w-10 group-data-[mode=compact]/book:h-8 group-data-[mode=compact]/book:w-8" : "h-8 w-8 group-data-[mode=compact]/book:h-7 group-data-[mode=compact]/book:w-7",
                )}
              >
                <Icon name={m.icon} className={m.big ? "h-5 w-5" : "h-4 w-4"} />
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={cn("font-ps-ceremony leading-[1.15]", m.big ? "text-[1.0625rem]" : "text-[0.9375rem]")}>{m.title}</span>
                <span className="line-clamp-2 text-[0.71875rem] leading-[1.35] text-ps-ink-soft">{m.desc}</span>
              </span>
            </>
          )
          return (
            <li key={m.id}>
              {showYear && (
                <h3 className="ps-num mb-0.5 mt-2 border-b border-ps-ink/22 pb-0.5 font-ps text-[0.8125rem] font-semibold text-ps-ink-soft first:mt-0">
                  {date.year}
                </h3>
              )}
              <div className="flex items-start gap-2.5 py-[7px] group-data-[mode=compact]/book:py-[3px]">
                <span className="ps-num w-[44px] flex-none pt-1 text-right font-ps-mono text-[0.71875rem] font-medium leading-[1.2] text-ps-ink-soft">
                  {date.day}
                  <br />
                  {date.month}
                </span>
                {m.ref ? (
                  <button
                    type="button"
                    onClick={() => book.go.ficha(m.ref as string, m.refChapter ?? "logros")}
                    className="flex min-w-0 flex-1 items-start gap-2.5 rounded-md text-left text-ps-ink hover:bg-white/50"
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">{body}</div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
