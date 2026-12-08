"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { ItemImage } from "@/lib/ItemImage"
import { useArcadeDeliveries, type ArcadeDeliveryItem } from "../../_hooks/queries"
import { useOnline } from "../../_hooks/useOnline"
import { raritySkin } from "../../_utils/rarity"
import { Button, Icon, Panel, Skeleton } from "../../_components/ui"

/** "12 dic 2026, 18:04" in the player's language. */
function formatWhen(iso: string, locale: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(d)
}

function DeliveryRow({ row }: { row: ArcadeDeliveryItem }) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const locale = useLocale()
  const skin = raritySkin(row.rarity)
  const name = getItemName(tRoot, row.itemId, row.itemType)
  // Rows delivered before the column existed carry no date: never invent one.
  const when =
    row.deliveredAt ? (
      <time dateTime={row.deliveredAt} className="font-ar-mono text-[0.75rem] tabular-nums text-ar-ink-dim">
        {formatWhen(row.deliveredAt, locale)}
      </time>
    ) : (
      <span className="font-ar text-[0.75rem] italic text-ar-ink-dim">{t("entregas.beforeToday")}</span>
    )

  return (
    <li
      className="flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2"
      style={{ borderColor: skin.bd, background: skin.bg }}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-md">
        <ItemImage type={row.itemType} itemId={row.itemData || row.itemId} size={36} />
      </span>
      {/* On phones the date sits under the name; from sm it gets its own column. */}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-ar text-[0.875rem] font-semibold text-ar-ink">{name}</span>
        <span className="sm:hidden">{when}</span>
      </span>
      <span className="shrink-0 font-ar-mono text-[0.75rem] font-bold tabular-nums text-ar-amber">×{row.amount}</span>
      <span className="hidden w-[8.5rem] shrink-0 text-right sm:block">{when}</span>
    </li>
  )
}

/** Paged list of what the player has already sent to the game, newest first. */
export function DeliveryList() {
  const t = useTranslations("arcade")
  const online = useOnline()
  const [page, setPage] = useState(1)
  const deliveries = useArcadeDeliveries(page)
  const data = deliveries.data

  if (deliveries.isLoading) {
    return (
      <Panel tone="deep" aria-busy="true" aria-label={t("common.loading")}>
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
      </Panel>
    )
  }

  if (deliveries.isError && !data) {
    return (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[0.8125rem] text-ar-danger">
          {online ? t("entregas.error") : t("entregas.offline")}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          icon={<Icon.Reset s={12} />}
          onClick={() => void deliveries.refetch()}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  }

  if (!data || data.total === 0) {
    return (
      <Panel tone="deep">
        <h2 className="font-ar-display text-[1rem] text-ar-ink">{t("entregas.empty.title")}</h2>
        <p className="mt-1.5 font-ar text-[0.8125rem] leading-relaxed text-ar-ink-dim">{t("entregas.empty.body")}</p>
      </Panel>
    )
  }

  const pageCount = Math.max(1, Math.ceil(data.total / data.limit))

  return (
    <Panel tone="deep">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-ar-display text-[1rem] text-ar-ink">{t("entregas.title")}</h2>
        <span className="font-ar text-[0.75rem] text-ar-ink-dim">{t("entregas.total", { count: data.total })}</span>
      </div>
      <p className="mb-3 font-ar text-[0.8125rem] text-ar-ink-dim">{t("entregas.intro")}</p>

      {deliveries.isError && (
        <p role="alert" className="mb-3 font-ar text-[0.75rem] text-ar-danger">
          {online ? t("entregas.error") : t("entregas.offline")}
        </p>
      )}

      <ul aria-label={t("entregas.listLabel")} className="space-y-1.5">
        {data.items.map((row) => (
          <DeliveryRow key={row.id} row={row} />
        ))}
      </ul>

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <Button
            variant="neutral"
            size="sm"
            icon={<Icon.Chevron s={12} dir="left" />}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            {t("entregas.prev")}
          </Button>
          <span className="font-ar-mono text-[0.75rem] tabular-nums text-ar-ink-dim">
            {t("entregas.page", { current: data.page, total: pageCount })}
          </span>
          <Button
            variant="neutral"
            size="sm"
            iconRight={<Icon.Chevron s={12} />}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            disabled={page >= pageCount}
          >
            {t("entregas.next")}
          </Button>
        </div>
      )}
    </Panel>
  )
}
