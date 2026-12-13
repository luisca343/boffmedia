"use client"

import { useCallback } from "react"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon, SlotLoc } from "../_types/pc.types"
import { PokemonSlot } from "./PokemonSlot"

export interface GridCell {
  mon: Mon | null
  /** `null` on a padded cell — see `PokemonSlot`. */
  loc: SlotLoc | null
}

export interface BoxGridProps {
  cells: GridCell[]
  droppable?: boolean
  /** locIds that filters dim in place. */
  dimmed?: ReadonlySet<string>
  /** Draw skeleton slots while the box is loading. */
  pending?: boolean
  onHover?: (mon: Mon | null, el: HTMLElement | null) => void
  onMove?: (from: SlotLoc, to: SlotLoc) => void
}

/**
 * 6 × 5, as wide as its frame allows: it must sit in a size container (BoxPanel's
 * `fit`) so `cqw`/`cqh` resolve. It hands each slot its hand/target/dim/flash state
 * as booleans, so the memoised slots only repaint when their own state changes.
 */
export function BoxGrid({ cells, droppable = true, dimmed, pending = false, onHover, onMove }: BoxGridProps) {
  const hand = usePcUi((s) => s.hand)
  const flash = usePcUi((s) => s.flash)
  const handId = hand ? locId(hand) : null

  const rangeIds = useCallback(
    () => cells.flatMap((c) => (c.mon && c.loc ? [locId(c.loc)] : [])),
    [cells],
  )

  return (
    <div className="grid aspect-[6/5] w-[min(100cqw,calc(100cqh*1.2))] max-w-[47.5rem] grid-cols-6 gap-[clamp(4px,1.3cqw,10px)] pcq-999:pcig:!gap-1">
      {cells.map((c, i) => {
        const id = c.loc ? locId(c.loc) : ""
        const canDrop = droppable && !!c.loc
        return (
          <PokemonSlot
            key={c.loc ? id : `pad-${i}`}
            mon={c.mon}
            loc={c.loc}
            droppable={canDrop}
            hand={id !== "" && id === handId}
            target={canDrop && handId != null && id !== handId}
            dim={id !== "" && (dimmed?.has(id) ?? false)}
            flash={id !== "" && flash.includes(id)}
            pending={pending}
            onHover={onHover}
            onMove={onMove}
            rangeIds={rangeIds}
          />
        )
      })}
    </div>
  )
}
