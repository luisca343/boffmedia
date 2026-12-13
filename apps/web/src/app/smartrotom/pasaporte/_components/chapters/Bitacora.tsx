"use client"

// PAPER. The Visados leaf: rubber stamps inked into the sheet. A stamp is a button; picking one
// asks the book for its slip (drawn by BookSpread beside the book, or by the phone's sheet), so
// this file draws no slip. The book's `select.stamp` toggles: picking the open one closes it.

import { useLocale, useTranslations } from "next-intl"
import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"
import type { TravelStamp } from "../../_types"
import { stampDate } from "../../_utils/dates"
import type { LayoutMode } from "../../_utils/layout"
import type { ChapterProps } from "../Leaf"
import { LeafHead } from "./Indice"

/** The ink a stamp is pressed in, by what put it there. Literal classes, `currentColor` does the rest. */
const INK: Record<TravelStamp["kind"], string> = {
  viaje: "text-ps-info",
  gimnasio: "text-ps-oxblood",
  liga: "text-ps-gild-ink",
  evento: "text-ps-plum",
}

/** The legend dot, same inks as the stamps, as backgrounds. */
const DOT: Record<TravelStamp["kind"], string> = {
  viaje: "bg-ps-info",
  gimnasio: "bg-ps-oxblood",
  liga: "bg-ps-gild-ink",
  evento: "bg-ps-plum",
}

const LEGEND: Record<TravelStamp["kind"], string> = {
  viaje: "bitacora.legend.viaje",
  gimnasio: "bitacora.legend.gimnasio",
  liga: "bitacora.legend.liga",
  evento: "bitacora.legend.evento",
}
const KINDS: TravelStamp["kind"][] = ["viaje", "gimnasio", "liga", "evento"]

/** Stamp box per layout and shape (the design's widths and heights, in px). */
const SIZE: Record<LayoutMode, Record<TravelStamp["shape"], [number, number]>> = {
  wide: { rect: [132, 100], circle: [110, 110], oval: [138, 96] },
  narrow: { rect: [120, 94], circle: [104, 104], oval: [126, 90] },
  compact: { rect: [108, 74], circle: [86, 86], oval: [112, 72] },
  phone: { rect: [128, 96], circle: [108, 108], oval: [134, 92] },
}

const SHAPE: Record<TravelStamp["shape"], string> = {
  rect: "rounded-[5px]",
  circle: "rounded-full",
  oval: "rounded-[50%]",
}

/**
 * One inked stamp, drawn as the visual only (the book wraps it in a button; the styleguide shows
 * it bare). `index` is kept for callers that number their stamps.
 */
export function Stamp({ stamp, size }: { stamp: TravelStamp; index?: number; size?: [number, number] }) {
  const date = stampDate(stamp.date, useLocale())
  const [w, h] = size ?? SIZE.wide[stamp.shape]
  const style: CSSProperties = { width: w, height: h, transform: `rotate(${stamp.rot}deg)` }
  return (
    <span
      style={style}
      className={cn(
        "relative grid place-content-center gap-px border-[2.5px] px-2 text-center mix-blend-multiply",
        INK[stamp.kind],
        SHAPE[stamp.shape],
        stamp.gold ? "opacity-95" : "opacity-85",
      )}
    >
      <span aria-hidden="true" className={cn("pointer-events-none absolute inset-[4px] border", SHAPE[stamp.shape])} />
      <span className="relative line-clamp-2 font-ps-mono text-[0.71875rem] font-bold leading-[1.15] tracking-[.03em]">{stamp.place}</span>
      <span className="ps-num relative font-ps-mono text-[0.6875rem] font-bold leading-[1.15] tracking-[.03em]">
        {date.day} {date.month} {date.year}
      </span>
      <span className="relative line-clamp-2 font-ps-mono text-[0.65625rem] font-medium leading-[1.15] tracking-[.06em] group-data-[mode=compact]/book:hidden">
        {stamp.sub}
      </span>
    </span>
  )
}

export function Visados({ leaf, book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const byId = new Map(book.stamps.map((s) => [s.id, s]))
  const stamps = (leaf.ids ?? []).map((id) => byId.get(id)).filter((s): s is TravelStamp => !!s)
  const open = book.selection.stamp
  const total = leaf.total ?? book.stamps.length

  return (
    <>
      <LeafHead>{t("bitacora.heading")}</LeafHead>

      {leaf.first && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {KINDS.map((kind) => (
              <li key={kind} className="flex items-center gap-1.5 text-[0.71875rem] text-ps-ink-soft">
                {/* unslop-anything-ignore status-dot */}
                <i aria-hidden="true" className={cn("h-2 w-2 rounded-full", DOT[kind])} />
                {t(LEGEND[kind])}
              </li>
            ))}
          </ul>
          <span className="ps-num font-ps-mono text-[0.71875rem] font-medium text-ps-ink-soft">
            {t("bitacora.countFull", { count: total })}
          </span>
        </div>
      )}

      <ul className="grid min-h-0 flex-1 grid-cols-3 content-start justify-items-center gap-x-1 gap-y-2.5 group-data-[mode=compact]/book:gap-y-1.5">
        {stamps.map((stamp) => {
          const [w, h] = SIZE[book.layout.mode][stamp.shape]
          const date = stampDate(stamp.date, locale)
          const isOpen = open === stamp.id
          return (
            <li key={stamp.id} className="grid place-items-center">
              <button
                type="button"
                aria-current={isOpen ? "true" : "false"}
                aria-label={`${stamp.place}, ${stamp.sub}, ${date.numeric}`}
                onClick={() => book.select.stamp(isOpen ? null : stamp.id)}
                className={cn(
                  "grid place-items-center rounded-md outline-offset-2 hover:opacity-100",
                  isOpen && "outline outline-2 outline-ps-chapter-deep",
                )}
              >
                <Stamp stamp={stamp} size={[w, h]} />
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
