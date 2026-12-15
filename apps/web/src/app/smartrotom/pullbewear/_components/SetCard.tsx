"use client"

import { useTranslations } from "next-intl"
import type { PbCollection, PbGarment, PbSet } from "../_types"
import { isComplete, missingIds, missingPrice } from "../_utils/sets"
import { fmtMoney, isArchived, onSale } from "../_utils/shop"
import { accentStyle, GarmentStill } from "./GarmentCard"
import { PbIcon } from "./ui/PbIcon"

/** The stills of a set's pieces, at most four: a 2x2 stack, or one row on the short in-game window. */
export function SetStack({ set, garments }: { set: PbSet; garments: ReadonlyMap<string, PbGarment> }) {
  return (
    <span className="pb-stack">
      {set.items.slice(0, 4).map((i) => {
        const g = garments.get(i.garmentId)
        return g ? (
          <span key={g.id} className="pb-stack-c">
            <GarmentStill garment={g} />
          </span>
        ) : null
      })}
    </span>
  )
}

export interface SetCardProps {
  set: PbSet
  collection: PbCollection | undefined
  garments: ReadonlyMap<string, PbGarment>
  owned: ReadonlySet<string>
  /** The garment ids in the basket. */
  basket: readonly string[]
  onOpen: (setId: string) => void
  /** Puts the missing pieces in the basket. */
  onAdd: (garmentIds: string[]) => void
  /** Leaves the «Archivo» flag off: inside the Archivo filter the banner already says it. */
  hideFlag?: boolean
}

/** A set in the grid: its pieces' stills, how many are missing, and the price of the missing ones. */
export function SetCard({ set, collection, garments, owned, basket, onOpen, onAdd, hideFlag }: SetCardProps) {
  const t = useTranslations("pullbewear.sets")
  const sale = onSale(collection)
  const archived = isArchived(collection)
  const ta = useTranslations("pullbewear.archive")
  const missing = missingIds(set, owned)
  const complete = isComplete(set, owned)
  const inBasket = missing.length > 0 && missing.every((id) => basket.includes(id))
  const canAdd = sale && !complete && !inBasket

  return (
    <article className="pb-card pb-card-set" style={accentStyle(collection)}>
      <button type="button" className="pb-hit" onClick={() => onOpen(set.id)} aria-label={t("card.open", { name: set.name })} />
      <div className="pb-pic">
        {archived && !hideFlag ? <span className="pb-flag ink">{ta("flag")}</span> : null}
        <SetStack set={set} garments={garments} />
      </div>
      <div className="pb-card-b">
        <span className="pb-mono">
          {missing.length > 0 && missing.length < set.items.length
            ? t("kicker.missing", { count: missing.length })
            : t("kicker.pieces", { count: set.items.length })}
        </span>
        <b className="pb-name">{set.name}</b>
        <div className="pb-card-f">
          {complete ? (
            <span className="pb-own">
              <PbIcon name="check" />
              {t("complete")}
            </span>
          ) : sale ? (
            <span className="pb-tag">{fmtMoney(missingPrice(set, owned))}</span>
          ) : (
            <span className="pb-mono">{archived ? ta("noSale") : t("noSale")}</span>
          )}
          <span className="pb-sp" />
          {canAdd ? (
            <button type="button" className="pb-ib sm pb-add" onClick={() => onAdd(missing)} aria-label={t("card.add", { name: set.name })}>
              <PbIcon name="plus" />
            </button>
          ) : null}
        </div>
        {inBasket && !complete ? (
          <span className="pb-incesta">
            <PbIcon name="check" />
            {t("card.inBasket")}
          </span>
        ) : null}
      </div>
    </article>
  )
}
