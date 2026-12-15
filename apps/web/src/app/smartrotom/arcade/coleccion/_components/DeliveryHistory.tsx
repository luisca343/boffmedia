"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { useArcadeDeliveries, type ArcadeDeliveryItem } from "../../_hooks/queries"
import { useOnline } from "../../_hooks/useOnline"
import { levelOf } from "../../_utils/album"
import { artKindOf, ItemArt } from "../../_components/ItemArt"
import { Button, Icon, Skeleton } from "../../_components/ui"

/** "12 dic 2026, 18:04" in the player's language. */
function formatWhen(iso: string, locale: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(d)
}

function DeliveryRow({ row }: { row: ArcadeDeliveryItem }) {
  const tRoot = useTranslations()
  const locale = useLocale()
  return (
    <li className="ar-rar flex min-w-0 items-center gap-2.5 py-2" data-r={levelOf(row.rarity)}>
      <span
        aria-hidden
        className="grid h-9 w-9 shrink-0 place-items-center rounded-md border-2 border-[color:rgb(var(--ar-rc))] bg-ar-screen"
      >
        <ItemArt kind={artKindOf(row.itemType)} itemId={row.itemData || row.itemId} size={24} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate font-ar text-[14px] text-ar-ink">{getItemName(tRoot, row.itemId, row.itemType)}</b>
        {/* Rows delivered before the date column existed carry none: never invent one. */}
        {row.deliveredAt && (
          <time dateTime={row.deliveredAt} className="font-ar-mono text-[11.5px] text-ar-dim">
            {formatWhen(row.deliveredAt, locale)}
          </time>
        )}
      </span>
      <span className="shrink-0 font-ar-mono text-[13px] font-bold tabular-nums text-ar-ink">×{row.amount}</span>
    </li>
  )
}

/** What the player already sent to the game, newest first, a page at a time. */
export function DeliveryHistory() {
  const t = useTranslations("arcade")
  const online = useOnline()
  const [page, setPage] = useState(1)
  const deliveries = useArcadeDeliveries(page)
  const data = deliveries.data

  if (deliveries.isLoading) {
    return (
      <div aria-busy="true" aria-label={t("common.loading")} className="space-y-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 rounded-lg" />
        ))}
      </div>
    )
  }

  if (deliveries.isError && !data) {
    return (
      <div>
        <p role="alert" className="font-ar text-[14px] text-ar-bad">
          {online ? t("tray.history.error") : t("tray.history.offline")}
        </p>
        <Button
          variant="neutral"
          size="sm"
          className="mt-2.5"
          icon={<Icon.Reset s={12} />}
          onClick={() => void deliveries.refetch()}
        >
          {t("common.retry")}
        </Button>
      </div>
    )
  }

  if (!data || data.total === 0) {
    return (
      <div className="py-2">
        <b className="font-ar text-[15px] text-ar-ink">{t("tray.history.emptyTitle")}</b>
        <p className="mt-1 font-ar text-[14px] text-ar-dim">{t("tray.history.emptyBody")}</p>
      </div>
    )
  }

  const pageCount = Math.max(1, Math.ceil(data.total / data.limit))

  return (
    <div>
      {deliveries.isError && (
        <p role="alert" className="mb-2 font-ar text-[13px] text-ar-bad">
          {online ? t("tray.history.error") : t("tray.history.offline")}
        </p>
      )}
      <ul aria-label={t("tray.history.listLabel")} className="divide-y divide-ar-line">
        {data.items.map((row) => (
          <DeliveryRow key={row.id} row={row} />
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-ar text-[13px] text-ar-dim">
        <span>{t("tray.history.total", { count: data.total })}</span>
        {pageCount > 1 && (
          <span className="inline-flex items-center gap-2">
            <Button
              variant="neutral"
              size="sm"
              iconOnly
              aria-label={t("tray.history.prev")}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <Icon.Chevron s={12} dir="left" />
            </Button>
            <span className="font-ar-mono tabular-nums">
              {t("tray.history.page", { current: data.page, total: pageCount })}
            </span>
            <Button
              variant="neutral"
              size="sm"
              iconOnly
              aria-label={t("tray.history.next")}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              disabled={page >= pageCount}
            >
              <Icon.Chevron s={12} />
            </Button>
          </span>
        )}
      </div>
    </div>
  )
}
