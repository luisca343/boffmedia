"use client"

import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { useAccount, usePlayerSkin } from "../_hooks/queries"
import type { PbCollection, PbGarment } from "../_types"
import { fmtMoney, isArchived, onSale } from "../_utils/shop"
import { accentStyle, GarmentStill, HeartButton } from "./GarmentCard"
import { PbViewer } from "./PbViewer"
import { PbIcon } from "./ui/PbIcon"

export interface GarmentPanelProps {
  garment: PbGarment
  collection: PbCollection | undefined
  owned: boolean
  inBasket: boolean
  /** `true` for a signed-in player with a linked account; others browse and cannot pay. */
  canBuy: boolean
  onAdd: (garmentId: string) => void
  onRemove: (garmentId: string) => void
  /** Opens the gift sheet for this garment. */
  onGift: (garmentId: string) => void
  onClose: () => void
  /** The heart; absent for a guest. */
  saved?: boolean
  onToggleSave?: (garmentId: string) => void
}

/**
 * The garment's side panel (a full sheet under the narrow breakpoint). A dialog, not a modal: the
 * shop behind stays live on a wide window. Escape and the close button hand focus back to whatever
 * opened it, the card.
 */
export function GarmentPanel({ garment, collection, owned, inBasket, canBuy, onAdd, onRemove, onGift, onClose, saved, onToggleSave }: GarmentPanelProps) {
  const t = useTranslations("pullbewear")
  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const sale = onSale(collection)
  const archived = isArchived(collection)
  const skin = usePlayerSkin(useAccount().uuid)

  useEffect(() => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()
    return () => {
      const opener = openerRef.current
      if (opener && opener.isConnected) opener.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <aside className="pb-panel" role="dialog" aria-label={garment.name} style={accentStyle(collection)}>
      <div className="pb-panel-h">
        <span className="pb-mono">{collection?.name ?? ""}</span>
        {archived ? <span className="pb-flag ink">{t("archive.flag")}</span> : null}
        <span className="pb-sp" />
        {onToggleSave ? <HeartButton garment={garment} saved={Boolean(saved)} onToggle={onToggleSave} /> : null}
        <button ref={closeRef} type="button" className="pb-ib" onClick={onClose} aria-label={t("panel.close")}>
          <PbIcon name="close" />
        </button>
      </div>
      <div className="pb-panel-s">
        <div className="pb-pv">
          <div className="pb-pic">
            <PbViewer garments={[garment]} skinUrl={skin.url} fallback={<GarmentStill garment={garment} eager />} />
          </div>
          <div className="pb-pv-t">
            {owned ? (
              <div className="pb-row">
                <span className="pb-own">
                  <PbIcon name="check" />
                  {t("panel.owned")}
                </span>
              </div>
            ) : null}
            <h2 className="pb-title">{garment.name}</h2>
            {sale && !owned ? (
              <div className="pb-row">
                <span className="pb-tag lg">{fmtMoney(garment.price)}</span>
              </div>
            ) : null}
          </div>
        </div>
        <p>{garment.description}</p>
        <dl className="pb-dl">
          <dt>{t("panel.ref")}</dt>
          <dd>{garment.ref}</dd>
          <dt>{t("panel.slot")}</dt>
          <dd>{t(`tienda.slots.${garment.slot}`)}</dd>
          <dt>{t("panel.collection")}</dt>
          <dd>{collection?.name ?? ""}</dd>
          <dt>{t("panel.size")}</dt>
          <dd>{t("panel.sizeValue")}</dd>
          <dt>{t("panel.buy")}</dt>
          <dd>{t("panel.buyValue")}</dd>
        </dl>
      </div>
      <div className="pb-panel-f">
        {owned ? (
          <span style={{ fontSize: 13 }}>{t("panel.ownedNote")}</span>
        ) : !sale ? (
          <span className="pb-mono">{archived ? t("archive.row") : t("panel.notOnSale")}</span>
        ) : inBasket ? (
          <>
            <span className="pb-incesta" style={{ marginTop: 0 }}>
              <PbIcon name="check" />
              {t("panel.inBasket")}
            </span>
            <button type="button" className="pb-btn" onClick={() => onRemove(garment.id)}>
              {t("panel.remove")}
            </button>
          </>
        ) : (
          <>
            {!canBuy ? <span className="pb-dim" style={{ fontSize: 13 }}>{t("panel.needAccount")}</span> : null}
            <button type="button" className="pb-btn pri" onClick={() => onAdd(garment.id)}>
              {t("panel.add")}
            </button>
          </>
        )}
        {sale && canBuy ? (
          <button type="button" className="pb-btn" onClick={() => onGift(garment.id)}>
            <PbIcon name="gift" />
            {t("gift.panel.gift")}
          </button>
        ) : null}
      </div>
    </aside>
  )
}
