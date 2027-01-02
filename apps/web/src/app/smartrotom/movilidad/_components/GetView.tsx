"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SHOPS, type Shop } from "../_utils/place"
import { MbIcon } from "./icons"

/** «Conseguir uno»: the three ways to get a vehicle, and the way to sell one. */
export function GetView({ shop, onShop, onSell, children }: { shop: Shop; onShop: (shop: Shop) => void; onSell?: () => void; children: React.ReactNode }) {
  const t = useTranslations("movil.get")
  return (
    <div className="mb-get">
      <nav className="mb-shops" aria-label={t("label")}>
        {SHOPS.map((key) => (
          <button key={key} type="button" aria-current={key === shop ? "page" : undefined} onClick={() => onShop(key)}>
            {t(key)}
          </button>
        ))}
        {onSell ? (
          <button type="button" className="mb-sell" onClick={onSell}>
            <MbIcon name="tag" />
            {t("sell")}
          </button>
        ) : null}
      </nav>
      <div className="mb-shop">{children}</div>
    </div>
  )
}
