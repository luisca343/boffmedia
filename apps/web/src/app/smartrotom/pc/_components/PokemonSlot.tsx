"use client"

import { memo, useCallback, useEffect, type MouseEvent, type PointerEvent } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { useMarks, useSetMark } from "../_hooks/queries"
import { dropAttrs, isOver, useDragLayer } from "../_hooks/useDrag"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon, SlotLoc } from "../_types/pc.types"
import { hasItem, isFainted, isShiny, prettyItem } from "../_utils/derive"
import { markOf } from "../_utils/marks"
import { isNuevo } from "../_utils/nuevo"
import { TONE_TEXT } from "../_utils/tones"
import { GenderIconFor, Icon, ItemDot, Sprite } from "./ui"

export interface SlotClickOptions {
  loc: SlotLoc | null
  occupied: boolean
  /** A hand click lands here: the one `usePcMove().move`, owned by the parent. */
  onMove?: (from: SlotLoc, to: SlotLoc) => void
  /** The locIds a Mayus-range runs through, in order. Only called on a Mayus click. */
  rangeIds?: () => string[]
}

/**
 * The tap model shared by storage tiles and dock tiles. Click selects; clicking the
 * selected one again picks it up; with a hand, a click places it; Ctrl toggles and
 * Mayus ranges. It reads the store on demand, so 60 tiles hold no subscription for it.
 */
export function useSlotClick({ loc, occupied, onMove, rangeIds }: SlotClickOptions) {
  return useCallback(
    (e: MouseEvent) => {
      if (!loc) return
      const ui = usePcUi.getState()
      if (ui.queue) return
      const id = locId(loc)

      if (ui.hand) {
        if (locId(ui.hand) === id) ui.setHand(null)
        else onMove?.(ui.hand, loc)
        return
      }
      if (!occupied) {
        ui.setDetail(null)
        ui.clearSelection()
        return
      }
      if (e.ctrlKey || e.metaKey) ui.toggleSelected(id)
      else if (e.shiftKey) ui.selectRange(id, rangeIds?.() ?? [id])
      else if (ui.selected.size === 0 && ui.detail && locId(ui.detail) === id) ui.setHand(loc)
      else ui.selectOnly(loc)
    },
    [loc, occupied, onMove, rangeIds],
  )
}

export interface PokemonSlotProps {
  mon: Mon | null
  /**
   * `null` for a padded results cell: it draws as an empty slot so the results grid
   * keeps a box's exact frame, but it is nowhere, so it can never be a drop target.
   */
  loc: SlotLoc | null
  droppable?: boolean
  /** This slot's Pokémon is the one in hand. */
  hand?: boolean
  /** A hand is up and this slot is somewhere it could land. */
  target?: boolean
  /** Filters are on and this one does not match. */
  dim?: boolean
  /** It just received a Pokémon. */
  flash?: boolean
  /** Still loading: draws a skeleton. */
  pending?: boolean
  onHover?: (mon: Mon | null, el: HTMLElement | null) => void
  onMove?: (from: SlotLoc, to: SlotLoc) => void
  rangeIds?: () => string[]
  /** A shared box: no pick, drag, drop or marks; a click only calls `onSelect`. */
  readOnly?: boolean
  selected?: boolean
  onSelect?: () => void
}

/**
 * One storage cell. The state classes are additive rather than an enum because they
 * genuinely compose — a favourite can be selected, hovered as a drop target, and part
 * of a comparison at the same time.
 */
export const PokemonSlot = memo(function PokemonSlot({
  mon,
  loc,
  droppable = true,
  hand = false,
  target = false,
  dim = false,
  flash = false,
  pending = false,
  onHover,
  onMove,
  rangeIds,
  readOnly = false,
  selected = false,
  onSelect,
}: PokemonSlotProps) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const { drag, beginDrag } = useDragLayer()
  const id = loc ? locId(loc) : ""

  const isDetail = usePcUi((s) => id !== "" && s.selected.size === 0 && s.detail != null && locId(s.detail) === id)
  const isMulti = usePcUi((s) => id !== "" && s.selected.has(id))
  const isCompare = usePcUi((s) => id !== "" && s.compare.includes(id))
  const tileMarks = usePcUi((s) => s.tileMarks)
  const lastVisit = usePcUi((s) => s.lastVisit)
  const highlight = usePcUi((s) => s.nuevoHighlight)
  const seen = usePcUi((s) => !!mon && s.nuevoSeen.has(mon.key))
  const markSeen = usePcUi((s) => s.markNuevoSeen)

  const { data: marks } = useMarks()
  const setMark = useSetMark()
  const handleClick = useSlotClick({ loc, occupied: !!mon, onMove, rangeIds })

  const p = mon?.pokemon
  const favorite = mon && !readOnly ? markOf(marks ?? {}, mon.key).favorite : false
  const fainted = !!p && isFainted(p)
  const nuevoRaw = !readOnly && isNuevo(p?.capturedAt, lastVisit)
  const nuevo = nuevoRaw && !seen
  const dimmed = dim || (highlight && !!mon && !nuevoRaw)

  // Looking at it clears its mark for this session.
  const looked = isDetail || isMulti
  useEffect(() => {
    if (nuevo && looked && mon) markSeen(mon.key)
  }, [nuevo, looked, mon, markSeen])
  const dragging = !!drag?.active && id !== "" && drag.items.some((m) => locId(m.loc) === id)
  const dropping = !!drag?.active && droppable && !!loc && isOver(drag.over, loc)

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (mon && !readOnly) beginDrag(e, mon)
  }

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (drag?.active || pending) return
    if (readOnly) onSelect?.()
    else handleClick(e)
  }

  // Right-click is the favourite toggle — the one destructive-free action worth a
  // shortcut, and the only use we make of the context menu.
  const onContextMenu = (e: MouseEvent<HTMLButtonElement>) => {
    if (!mon || readOnly || setMark.isPending) return
    e.preventDefault()
    setMark.mutate({ key: mon.key, patch: { favorite: !favorite } })
  }

  // In hand, multi and selected are not drawn: the dashed slot is the only state that matters.
  const className = [
    "pc-slot",
    !mon && "pc-slot-empty",
    pending && "pc-slot-pending",
    hand && "pc-slot-hand",
    !hand && isMulti && "pc-slot-multi",
    !hand && !isMulti && (isDetail || selected) && "pc-slot-selected",
    isCompare && "pc-slot-compare",
    target && !hand && "pc-slot-target",
    dimmed && "pc-slot-dim",
    fainted && "pc-slot-ko",
    flash && "pc-slot-flash",
    dropping && "pc-slot-drop",
    dragging && "pc-slot-dragging",
    favorite && "pc-slot-fav",
  ]
    .filter(Boolean)
    .join(" ")

  const label = pending
    ? t("common.loading")
    : p
      ? [
          t("slot.label", { name: names.pokemonName(p), level: p.level }),
          isShiny(p) && t("slot.shiny"),
          hasItem(p) && t("slot.item", { item: prettyItem(p.item) }),
          favorite && t("slot.favorite"),
          fainted && t("slot.fainted"),
          nuevo && t("nuevo.mark"),
        ]
          .filter(Boolean)
          .join(", ")
      : t("slot.empty", { n: (loc?.index ?? 0) + 1 })

  return (
    <button
      type="button"
      tabIndex={mon ? 0 : -1}
      aria-label={label}
      className={className}
      style={{ touchAction: "none" }}
      {...(droppable && loc && !readOnly ? dropAttrs(loc) : {})}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onMouseEnter={(e) => mon && onHover?.(mon, e.currentTarget)}
      onMouseLeave={() => onHover?.(null, null)}
    >
      {p && !pending && (
        <>
          <Sprite
            dex={p.dex}
            form={p.form}
            palette={p.palette}
            className="absolute inset-[7%] h-[86%] w-[86%]"
          />

          {isShiny(p) && (
            <span className={`absolute left-[3px] top-[3px] flex ${TONE_TEXT.warn}`}>
              <Icon name="sparkles" size={13} fill="currentColor" />
            </span>
          )}
          {tileMarks && (
            <span className="absolute right-[3px] top-[3px] flex">
              <GenderIconFor pokemon={p} size={13} />
            </span>
          )}
          {tileMarks && hasItem(p) && (
            <span className="absolute bottom-[3px] left-[3px] flex pcq-699:hidden">
              <ItemDot pokemon={p} size={12} />
            </span>
          )}
          {favorite && (
            <span className={`absolute bottom-[3px] right-[3px] flex pcq-699:hidden ${TONE_TEXT.bad}`}>
              <Icon name="heart" size={12} fill="currentColor" />
            </span>
          )}

          {nuevo && (
            <>
              {/* Phone and game compact: the corner mark only, the chip would cover the sprite. */}
              <span className="pointer-events-none absolute left-1/2 top-[3px] rounded bg-pc-accent px-1 text-[0.6875rem] font-bold leading-[0.875rem] text-pc-bg pcq-699:hidden pcig:hidden">
                {t("nuevo.mark")}
              </span>
              <span
                role="img"
                aria-label={t("nuevo.mark")}
                className="pointer-events-none absolute left-1/2 top-[3px] hidden h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-pc-accent ring-1 ring-pc-bg pcq-699:block pcig:block"
              />
            </>
          )}

          {fainted && (
            <span className="pointer-events-none absolute bottom-[5px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-pc-bg/[.85] px-[5px] font-pc-mono text-[0.6875rem] font-bold leading-[0.9375rem] tracking-[.04em] text-pc-rose pcq-999:hidden">
              {t("slot.faintedShort")}
            </span>
          )}

          {isMulti && !hand && (
            <span className="pointer-events-none absolute inset-0 flex items-start justify-end rounded-[inherit] bg-pc-cyan/[.18] p-1">
              <span className="flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded-pc-pill bg-pc-cyan text-pc-bg">
                <Icon name="check" size={12} stroke={3} />
              </span>
            </span>
          )}
        </>
      )}
    </button>
  )
})
