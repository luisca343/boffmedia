"use client"

import { useRef, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import type { PbCollection, PbGarment, PbSlot } from "../_types"
import { fmtMoney, isArchived, onSale } from "../_utils/shop"
import { GarmentStill } from "./GarmentCard"
import { PbIcon } from "./ui/PbIcon"

export interface SlotRowProps {
  slot: PbSlot
  garments: PbGarment[]
  /** The garment on this slot, or `null` for «Nada». */
  selectedId: string | null
  owned: ReadonlySet<string>
  collections: ReadonlyMap<string, PbCollection>
  onPick: (garmentId: string | null) => void
}

/**
 * One body part of the Probador: a heading that says what is on, and a horizontal strip of
 * thumbnails with radio semantics (one or none), «Nada» first. Arrows move the choice.
 */
export function SlotRow({ slot, garments, selectedId, owned, collections, onPick }: SlotRowProps) {
  const t = useTranslations("pullbewear")
  const group = useRef<HTMLDivElement>(null)
  const selected = garments.find((g) => g.id === selectedId)

  const options: Array<string | null> = [null, ...garments.map((g) => g.id)]
  const current = selected ? options.indexOf(selected.id) : 0

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (step === 0) return
    e.preventDefault()
    const next = (current + step + options.length) % options.length
    onPick(options[next])
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
  }

  const priceOf = (g: PbGarment) => (owned.has(g.id) ? null : onSale(collections.get(g.collectionId)) ? fmtMoney(g.price) : undefined)

  return (
    <section className="pb-slot" aria-labelledby={`pb-slot-${slot}`}>
      <h2 className="pb-sec pb-slot-h" id={`pb-slot-${slot}`}>
        {t(`tienda.slots.${slot}`)}
        <small>
          {selected
            ? `${selected.name} · ${owned.has(selected.id) ? t("probador.mine") : isArchived(collections.get(selected.collectionId)) ? t("archive.row") : (priceOf(selected) ?? t("tienda.card.noSale"))}` : t("probador.nothing")}
        </small>
      </h2>
      <div ref={group} className="pb-strip" role="radiogroup" aria-labelledby={`pb-slot-${slot}`} onKeyDown={onKeyDown}>
        <button
          type="button"
          role="radio"
          aria-checked={!selected}
          tabIndex={!selected ? 0 : -1}
          className={`pb-tile${!selected ? " on" : ""}`}
          onClick={() => onPick(null)}
        >
          <span className="pb-pic pb-tile-p pb-tile-none">
            <PbIcon name="nada" />
          </span>
          <b>{t("probador.none")}</b>
        </button>
        {garments.map((g) => {
          const on = g.id === selected?.id
          const price = priceOf(g)
          return (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              className={`pb-tile${on ? " on" : ""}`}
              onClick={() => onPick(g.id)}
            >
              <span className="pb-pic pb-tile-p">
                <GarmentStill garment={g} />
              </span>
              <b>{g.name}</b>
              <span className="pb-mono pb-tile-s">{owned.has(g.id) ? t("probador.mineTag") : isArchived(collections.get(g.collectionId)) ? t("archive.tile") : (price ?? t("probador.notOnSale"))}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
