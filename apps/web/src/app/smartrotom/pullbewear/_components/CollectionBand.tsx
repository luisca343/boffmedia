"use client"

import { useTranslations } from "next-intl"
import type { PbCollection } from "../_types"
import { useDayMonth } from "../_hooks/useFormat"
import { daysLeft } from "../_utils/shop"
import { accentStyle } from "./GarmentCard"

/**
 * The running collection's banner: its name, how long it sells for and one action. Hidden at the
 * in-game window height by the stylesheet. The accent block carries the garment count so the
 * colour is never the only thing it says.
 */
export function CollectionBand({
  collection,
  garmentCount,
  onSee,
}: {
  collection: PbCollection
  garmentCount: number
  onSee: (collectionId: string) => void
}) {
  const t = useTranslations("pullbewear.tienda")
  const ta = useTranslations("pullbewear.archive")
  const dayMonth = useDayMonth()
  const days = daysLeft(collection)
  const until = collection.saleEnd ? dayMonth(collection.saleEnd) : ""
  return (
    <section className="pb-band" style={accentStyle(collection)} aria-label={collection.name}>
      <div className="pb-band-t">
        <span className="pb-flag">
          {t("band.on")} · {until ? ta("until", { date: until }) : t("band.open")}
        </span>
        <h2>{collection.name}</h2>
        {days != null ? <span className="pb-mono">{t("band.daysLeft", { count: days })}</span> : null}
        <div className="pb-row">
          <button type="button" className="pb-btn pri" onClick={() => onSee(collection.id)}>
            {t("band.see")}
          </button>
        </div>
      </div>
      <div className="pb-band-a" aria-hidden="true">
        {garmentCount}
      </div>
    </section>
  )
}
