"use client"

import { useState, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { ASSET, staticAsset } from "@/lib/assets"
import type { PbCollection, PbGarment } from "../_types"
import { accentInk, fmtMoney, isArchived, onSale } from "../_utils/shop"
import { BewearMark } from "./ui/BewearMark"
import { PbIcon } from "./ui/PbIcon"

/** The collection's accent as the scope's `--pb-acc`, so flags and bands inside paint in its colour. */
export function accentStyle(collection: PbCollection | undefined): CSSProperties | undefined {
  if (!collection) return undefined
  return { "--pb-acc": collection.accent, "--pb-accink": accentInk(collection.accent) } as CSSProperties
}

/**
 * The garment's mannequin still (480x480, transparent). A missing file is expected until the stills
 * are built, so a failed load shows the Bewear mark instead of a broken image.
 */
export function GarmentStill({ garment, eager }: { garment: PbGarment; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span role="img" aria-label={garment.name} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "var(--pb-dim)" }}>
        <BewearMark />
      </span>
    )
  }
  return (
    <img
      src={staticAsset(ASSET.smartrotom.armourers, "pullbewear", `${garment.asset}.still.png`)}
      alt={garment.name}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}

/** The heart on a card or in the panel: `aria-pressed`, filled when saved. */
export function HeartButton({ garment, saved, onToggle, small }: { garment: PbGarment; saved: boolean; onToggle: (garmentId: string) => void; small?: boolean }) {
  const t = useTranslations("pullbewear.saved")
  return (
    <button
      type="button"
      className={`pb-ib${small ? " sm pb-heart" : ""}${saved ? " on" : ""}`}
      aria-pressed={saved}
      aria-label={t(saved ? "unsave" : "save", { name: garment.name })}
      onClick={() => onToggle(garment.id)}
    >
      <PbIcon name="heart" />
    </button>
  )
}

export interface GarmentCardProps {
  garment: PbGarment
  collection: PbCollection | undefined
  owned: boolean
  inBasket: boolean
  onOpen: (garmentId: string) => void
  onAdd: (garmentId: string) => void
  /** The heart. Absent for a guest: no control is drawn. */
  saved?: boolean
  onToggleSave?: (garmentId: string) => void
  /** Leaves the «Archivo» flag off: inside the Archivo filter the banner already says it. */
  hideFlag?: boolean
}

export function GarmentCard({ garment, collection, owned, inBasket, onOpen, onAdd, saved, onToggleSave, hideFlag }: GarmentCardProps) {
  const t = useTranslations("pullbewear")
  const sale = onSale(collection)
  const archived = isArchived(collection)
  const canAdd = sale && !owned && !inBasket

  return (
    <article className="pb-card" style={accentStyle(collection)}>
      <button type="button" className="pb-hit" onClick={() => onOpen(garment.id)} aria-label={t("tienda.card.open", { name: garment.name })} />
      <div className="pb-pic">
        {archived && !hideFlag ? <span className="pb-flag ink">{t("archive.flag")}</span> : null}
        <GarmentStill garment={garment} />
      </div>
      {onToggleSave ? <HeartButton garment={garment} saved={Boolean(saved)} onToggle={onToggleSave} small /> : null}
      <div className="pb-card-b">
        <span className="pb-mono">
          {collection ? `${collection.name} · ` : ""}
          {t(`tienda.slots.${garment.slot}`)}
        </span>
        <b className="pb-name">{garment.name}</b>
        <div className="pb-card-f">
          {owned ? (
            <span className="pb-own">
              <PbIcon name="check" />
              {t("tienda.card.owned")}
            </span>
          ) : sale ? (
            <span className="pb-tag">{fmtMoney(garment.price)}</span>
          ) : (
            <span className="pb-mono">{archived ? t("archive.noSale") : t("tienda.card.noSale")}</span>
          )}
          <span className="pb-sp" />
          {canAdd ? (
            <button type="button" className="pb-ib sm pb-add" onClick={() => onAdd(garment.id)} aria-label={t("tienda.card.add", { name: garment.name })}>
              <PbIcon name="plus" />
            </button>
          ) : null}
        </div>
        {inBasket && !owned ? (
          <span className="pb-incesta">
            <PbIcon name="check" />
            {t("tienda.card.inBasket")}
          </span>
        ) : null}
      </div>
    </article>
  )
}
