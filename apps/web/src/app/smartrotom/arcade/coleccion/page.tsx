"use client"

import { useCallback, useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { ArcadeInventoryItem } from "@boffmedia/shared"
import { getItemName } from "@/lib/intlUtils"
import { useArcadeInventory, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { collectionItems, resolveBoxes } from "../_utils/inventory"
import { Button, Icon, Panel, Skeleton } from "../_components/ui"
import { ItemDialog } from "../_components/ItemDialog"
import { PremiosHeader } from "../_components/PremiosHeader"
import { CollectionGrid } from "./_components/CollectionGrid"
import { CollectionStats } from "./_components/CollectionStats"
import { CollectionToolbar } from "./_components/CollectionToolbar"
import { DeliveryTray, isDeliverable } from "./_components/DeliveryTray"
import { useCollectionFilter } from "./_hooks/useCollectionFilter"

export default function ColeccionPage() {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const uuid = useArcadeUuid()
  const inventory = useArcadeInventory()
  const config = useLootboxConfig()

  const [detail, setDetail] = useState<ArcadeInventoryItem | null>(null)
  const [markedIds, setMarkedIds] = useState<number[]>([])

  const items = collectionItems(inventory.data, resolveBoxes(config.data))
  const nameOf = useCallback(
    (item: ArcadeInventoryItem) => getItemName(tRoot, item.itemId, item.itemType),
    [tRoot],
  )
  const filter = useCollectionFilter(items, nameOf)

  // Marks are ids, so a row that disappears after a delivery drops out on its own.
  const marked = useMemo(() => {
    const byId = new Map(items.map((i) => [i.id, i]))
    return markedIds.flatMap((id) => {
      const item = byId.get(id)
      return item && isDeliverable(item) ? [item] : []
    })
  }, [items, markedIds])
  const markedSet = useMemo(() => new Set(marked.map((i) => i.id)), [marked])

  const toggleMark = (item: ArcadeInventoryItem) =>
    setMarkedIds((prev) => (prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]))

  let body: ReactNode

  if (inventory.isLoading || config.isLoading) {
    body = (
      <div className="space-y-4">
        <Skeleton className="h-[7.5rem] rounded-2xl" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-[10px]" />
          ))}
        </div>
      </div>
    )
  } else if (!uuid) {
    body = (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[0.8125rem] text-ar-amber">
          {t("common.loginRequired")}
        </p>
      </Panel>
    )
  } else if (inventory.isError) {
    body = (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[0.8125rem] text-ar-danger">
          {t("common.errorLoading")}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          icon={<Icon.Reset s={12} />}
          onClick={() => void inventory.refetch()}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  } else {
    body = (
      <>
        <div className="grid items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_18.75rem]">
          <div className="min-w-0">
            <CollectionStats items={items} />

            <CollectionToolbar
              search={filter.search}
              onSearch={filter.onSearch}
              rarity={filter.rarity}
              onRarity={filter.onRarity}
              type={filter.type}
              onType={filter.onType}
              types={filter.types}
            />

            <CollectionGrid
              items={filter.paginated}
              matches={filter.filtered.length}
              owned={items.length}
              nameOf={nameOf}
              onSelect={setDetail}
              page={filter.page}
              pageCount={filter.pageCount}
              onPrevious={filter.onPrevious}
              onNext={filter.onNext}
              marked={markedSet}
              onToggleMark={toggleMark}
              isMarkable={isDeliverable}
            />
          </div>

          <DeliveryTray
            items={marked}
            onRemove={(id) => setMarkedIds((prev) => prev.filter((x) => x !== id))}
            onSent={() => setMarkedIds([])}
          />
        </div>

        <ItemDialog
          target={
            detail
              ? { id: detail.itemId, type: detail.itemType, data: detail.itemData, rarity: detail.rarity }
              : null
          }
          onClose={() => setDetail(null)}
        />
      </>
    )
  }

  return (
    <>
      <PremiosHeader />
      {body}
    </>
  )
}
