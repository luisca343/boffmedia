"use client"

import { useTranslations } from "next-intl"
import type { Market } from "../_hooks/useMarket"

/** What the market answered to the last thing asked of it. */
export function MarketSaid({ market }: { market: Market }) {
  const t = useTranslations("movil.market")
  if (!market.notice) return null
  return (
    <div role="status" className="gj-said" data-kind={market.notice}>
      <p>{t(`notice.${market.notice}`)}</p>
      {market.notice === "lost" ? (
        <button type="button" className="gj-link" onClick={market.refresh}>
          {t("check")}
        </button>
      ) : null}
    </div>
  )
}
