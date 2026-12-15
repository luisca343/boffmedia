"use client"

import { useEffect, useMemo, useRef } from "react"
import { useTranslations } from "next-intl"
import { useAccount, usePlayerSkin } from "../_hooks/queries"
import type { PbCollection, PbGarment, PbSet } from "../_types"
import { isComplete, missingIds, missingListPrice, missingPrice } from "../_utils/sets"
import { fmtMoney, isArchived, onSale } from "../_utils/shop"
import { accentStyle, GarmentStill } from "./GarmentCard"
import { PbViewer } from "./PbViewer"
import { SetStack } from "./SetCard"
import { PbIcon } from "./ui/PbIcon"

export interface SetPanelProps {
  set: PbSet
  collection: PbCollection | undefined
  garments: PbGarment[]
  owned: ReadonlySet<string>
  /** The garment ids in the basket. */
  basket: readonly string[]
  canBuy: boolean
  onAddMany: (garmentIds: string[]) => void
  onRemoveMany: (garmentIds: string[]) => void
  onClose: () => void
}

/**
 * The set's side panel: the whole set worn on the player's skin, the price of what is missing, and
 * each piece with its owned mark. «Añadir lo que falta» puts only the missing pieces in the Cesta;
 * the server prices them at their shares. A complete set is not purchasable.
 */
export function SetPanel({ set, collection, garments, owned, basket, canBuy, onAddMany, onRemoveMany, onClose }: SetPanelProps) {
  const t = useTranslations("pullbewear")
  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const skin = usePlayerSkin(useAccount().uuid)
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments])
  const pieces = useMemo(() => set.items.map((i) => byId.get(i.garmentId)).filter((g): g is PbGarment => g != null), [set, byId])

  const sale = onSale(collection)
  const archived = isArchived(collection)
  const missing = missingIds(set, owned)
  const complete = isComplete(set, owned)
  const inBasket = missing.length > 0 && missing.every((id) => basket.includes(id))
  const price = missingPrice(set, owned)
  const list = missingListPrice(set, owned, byId)
  const partly = missing.length < set.items.length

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
    <aside className="pb-panel" role="dialog" aria-label={set.name} style={accentStyle(collection)}>
      <div className="pb-panel-h">
        <span className="pb-mono">{t("sets.panel.kicker", { count: set.items.length })}</span>
        {archived ? <span className="pb-flag ink">{t("archive.flag")}</span> : null}
        <span className="pb-sp" />
        <button ref={closeRef} type="button" className="pb-ib" onClick={onClose} aria-label={t("panel.close")}>
          <PbIcon name="close" />
        </button>
      </div>
      <div className="pb-panel-s">
        <div className="pb-pv">
          <div className="pb-pic">
            <PbViewer garments={pieces} skinUrl={skin.url} fallback={<SetStack set={set} garments={byId} />} />
          </div>
          <div className="pb-pv-t">
            {complete ? (
              <div className="pb-row">
                <span className="pb-own">
                  <PbIcon name="check" />
                  {t("sets.complete")}
                </span>
              </div>
            ) : null}
            <h2 className="pb-title">{set.name}</h2>
            {sale && !complete ? (
              <div className="pb-row">
                <span className="pb-tag lg">{fmtMoney(price)}</span>
                {list > price ? (
                  <s className="pb-was">
                    <span className="pb-vh">{t("sets.panel.was")} </span>
                    {fmtMoney(list)}
                  </s>
                ) : null}
                <span className="pb-dim" style={{ fontSize: 13 }}>
                  {partly ? t("sets.panel.priceSome", { count: missing.length }) : t("sets.panel.priceAll")}
                </span>
              </div>
            ) : null}
          </div>
        </div>
        <dl className="pb-dl">
          <dt>{t("panel.ref")}</dt>
          <dd>{set.ref}</dd>
          <dt>{t("panel.collection")}</dt>
          <dd>{collection?.name ?? ""}</dd>
          <dt>{t("panel.buy")}</dt>
          <dd>{t("panel.buyValue")}</dd>
        </dl>
        <h3 className="pb-sec">{t("sets.panel.pieces")}</h3>
        <ul className="pb-list">
          {set.items.map((i) => {
            const g = byId.get(i.garmentId)
            if (!g) return null
            const mine = owned.has(g.id)
            return (
              <li key={g.id} className="pb-li">
                <span className="pb-thumb">
                  <GarmentStill garment={g} />
                </span>
                <div className="pb-li-t">
                  <b>{g.name}</b>
                  <small>{t(`tienda.slots.${g.slot}`)}</small>
                </div>
                {mine ? (
                  <span className="pb-own">
                    <PbIcon name="check" />
                    {t("sets.panel.owned")}
                  </span>
                ) : sale ? (
                  <b style={{ fontFamily: "var(--pb-fm)" }}>{fmtMoney(g.price)}</b>
                ) : null}
              </li>
            )
          })}
        </ul>
      </div>
      <div className="pb-panel-f">
        {complete ? (
          <span style={{ fontSize: 13 }}>{t("sets.panel.completeNote")}</span>
        ) : !sale ? (
          <span className="pb-mono">{archived ? t("archive.row") : t("sets.noSale")}</span>
        ) : inBasket ? (
          <>
            <span className="pb-incesta" style={{ marginTop: 0 }}>
              <PbIcon name="check" />
              {t("panel.inBasket")}
            </span>
            <button type="button" className="pb-btn" onClick={() => onRemoveMany(missing)}>
              {t("panel.remove")}
            </button>
          </>
        ) : (
          <>
            {!canBuy ? <span className="pb-dim" style={{ fontSize: 13 }}>{t("panel.needAccount")}</span> : null}
            <button type="button" className="pb-btn pri" onClick={() => onAddMany(missing)}>
              {partly ? t("sets.panel.addMissing", { price: fmtMoney(price) }) : t("sets.panel.addAll", { price: fmtMoney(price) })}
            </button>
          </>
        )}
      </div>
    </aside>
  )
}
