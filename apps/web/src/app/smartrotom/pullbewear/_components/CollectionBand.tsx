"use client"

import { useTranslations } from "next-intl"
import type { PbCollection } from "../_types"
import { useDayMonth } from "../_hooks/useFormat"
import { daysLeft } from "../_utils/shop"
import { accentStyle } from "./GarmentCard"

/**
 * The running collection's banner: its name, the last day it sells and how many days are left, and
 * one action. At the in-game window height the stylesheet folds it into a thin strip (name, date,
 * days) so the closing date never disappears. The accent block counts what the grid counts: the
 * garments and sets of this collection.
 */
export function CollectionBand({
  collection,
  itemCount,
  onSee,
}: {
  collection: PbCollection
  itemCount: number
  onSee: (collectionId: string) => void
}) {
  const t = useTranslations("pullbewear.tienda")
  const ta = useTranslations("pullbewear.archive")
  const dayMonth = useDayMonth()
  const days = daysLeft(collection)
  const until = collection.saleEnd ? dayMonth(collection.saleEnd) : ""
  return (
    <section className="pb-band" style={accentStyle(collection)} aria-label={`${t("band.on")}: ${collection.name}`}>
      <div className="pb-band-t">
        <span className="pb-flag">{until ? ta("until", { date: until }) : t("band.open")}</span>
        <h2>{collection.name}</h2>
        {days != null ? <span className="pb-mono">{t("band.daysLeft", { count: days })}</span> : null}
        <div className="pb-row">
          <button type="button" className="pb-btn pri" onClick={() => onSee(collection.id)}>
            {t("band.see")}
          </button>
        </div>
      </div>
      <div className="pb-band-a">
        <b>{itemCount}</b>
        <span>{t("band.countUnit", { count: itemCount })}</span>
      </div>
    </section>
  )
}
