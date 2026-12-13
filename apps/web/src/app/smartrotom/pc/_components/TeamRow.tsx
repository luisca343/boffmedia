"use client"

import type { MouseEvent, PointerEvent as ReactPointerEvent } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { useMarks, useSetMark } from "../_hooks/queries"
import { dropAttrs, isOver, useDragLayer } from "../_hooks/useDrag"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon, SlotLoc } from "../_types/pc.types"
import { hpPct, isFainted, isShiny } from "../_utils/derive"
import { markOf } from "../_utils/marks"
import { TONE_TEXT } from "../_utils/tones"
import { useSlotClick } from "./PokemonSlot"
import { Bar, Icon, ItemDot, Sprite, hpTone } from "./ui"

export interface TeamRowProps {
  mon: Mon | null
  index: number
  /** The game refused a party move: this tile takes no drops and cannot be dragged. */
  locked?: boolean
  hand?: boolean
  target?: boolean
  flash?: boolean
  dim?: boolean
  onMove?: (from: SlotLoc, to: SlotLoc) => void
  rangeIds?: () => string[]
}

/**
 * One of the six live party slots, as a dock tile. It takes the same tap model as a
 * storage slot, and carries what only a party member has: live HP.
 */
export function TeamRow({
  mon,
  index,
  locked = false,
  hand = false,
  target = false,
  flash = false,
  dim = false,
  onMove,
  rangeIds,
}: TeamRowProps) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const loc: SlotLoc = { kind: "party", index }
  const id = locId(loc)
  const { drag, beginDrag } = useDragLayer()
  const isDetail = usePcUi((s) => s.selected.size === 0 && s.detail != null && locId(s.detail) === id)
  const isMulti = usePcUi((s) => s.selected.has(id))
  const isCompare = usePcUi((s) => s.compare.includes(id))
  const { data: marks } = useMarks()
  const setMark = useSetMark()
  const handleClick = useSlotClick({ loc, occupied: !!mon, onMove, rangeIds })

  const over = !locked && isOver(drag?.active ? drag.over : null, loc)
  const p = mon?.pokemon
  const fainted = !!p && isFainted(p)
  const fav = mon && marks ? markOf(marks, mon.key).favorite : false

  const className = [
    "pc-slot !aspect-auto h-[3.25rem] flex items-center gap-1.5 px-1.5 text-left",
    "pcq-1359:flex-col pcq-1359:justify-center pcq-1359:gap-[3px] pcq-1359:py-[3px]",
    !mon && "pc-slot-empty justify-center text-xs text-pc-fg-subtle",
    hand && "pc-slot-hand",
    !hand && isMulti && "pc-slot-multi",
    !hand && !isMulti && isDetail && "pc-slot-selected",
    isCompare && "pc-slot-compare",
    target && !hand && !locked && "pc-slot-target",
    dim && "pc-slot-dim",
    fainted && "pc-slot-ko",
    flash && "pc-slot-flash",
    over && "pc-slot-drop",
    locked && "cursor-not-allowed opacity-[.55]",
  ]
    .filter(Boolean)
    .join(" ")

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (drag?.active) return
    handleClick(e)
  }

  return (
    <button
      type="button"
      tabIndex={mon ? 0 : -1}
      aria-label={
        p
          ? `${names.pokemonName(p)}, ${t("detail.level")} ${p.level}${fainted ? `, ${t("slot.fainted")}` : ""}`
          : t("dock.freeLabel", { n: index + 1 })
      }
      className={className}
      style={{ touchAction: "none" }}
      {...(locked ? {} : dropAttrs(loc))}
      onPointerDown={(e: ReactPointerEvent) => {
        if (mon && !locked) beginDrag(e, mon)
      }}
      onClick={onClick}
      onContextMenu={(e) => {
        if (!mon) return
        e.preventDefault()
        if (!setMark.isPending) setMark.mutate({ key: mon.key, patch: { favorite: !fav } })
      }}
    >
      {!mon || !p ? (
        t("dock.free")
      ) : (
        <>
          <span className="relative block h-9 w-9 flex-none pcq-1359:h-[1.875rem] pcq-1359:w-[1.875rem]">
            <Sprite dex={p.dex} form={p.form} palette={p.palette} className="h-full w-full" />
            {isShiny(p) && (
              <span className={`absolute -left-0.5 -top-0.5 flex ${TONE_TEXT.warn}`}>
                <Icon name="sparkles" size={10} fill="currentColor" />
                <span className="sr-only">{t("slot.shiny")}</span>
              </span>
            )}
            {fav && (
              <Icon
                name="heart"
                size={10}
                fill="currentColor"
                className={`absolute -right-0.5 -top-0.5 ${TONE_TEXT.bad}`}
              />
            )}
          </span>

          <span className="flex min-w-0 flex-1 flex-col gap-1 pcq-1359:w-full pcq-1359:flex-none">
            <span className="flex flex-wrap items-baseline gap-x-1.5 pcq-1359:hidden">
              <span title={names.pokemonName(p)} className="min-w-0 max-w-full truncate text-xs font-semibold leading-tight text-pc-fg">{names.pokemonName(p)}</span>
              <span className="flex-none font-pc-mono text-[0.6875rem] text-pc-fg-subtle">
                {t("dock.level", { level: p.level })}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              {fainted ? (
                <span className="min-w-0 flex-1 text-[0.6875rem] font-semibold leading-[0.875rem] text-pc-rose">
                  {t("slot.faintedMark")}
                </span>
              ) : (
                <Bar pct={Math.round(hpPct(p) * 100)} tone={hpTone(hpPct(p))} height={5} className="max-w-[8.75rem] flex-1 pcq-1359:max-w-none" />
              )}
              <ItemDot pokemon={p} />
            </span>
          </span>
        </>
      )}
    </button>
  )
}
