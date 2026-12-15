"use client"

import { useCallback, useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { useArcadeInventory, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { objetosStacks, resolveBoxes, type ObjetoStack } from "../_utils/inventory"
import { Button, Icon, Panel, Skeleton } from "../_components/ui"
import { ItemDialog } from "../_components/ItemDialog"
import { PremiosHeader } from "../_components/PremiosHeader"
import { CollectionGrid } from "./_components/CollectionGrid"
import { CollectionToolbar } from "./_components/CollectionToolbar"
import { DeliveryTray } from "./_components/DeliveryTray"
import { useCollectionFilter } from "./_hooks/useCollectionFilter"

export default function ColeccionPage() {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const uuid = useArcadeUuid()
  const inventory = useArcadeInventory()
  const config = useLootboxConfig()

  const [detail, setDetail] = useState<ObjetoStack | null>(null)
  const [markedKeys, setMarkedKeys] = useState<string[]>([])

  const nameOf = useCallback(
    (stack: Pick<ObjetoStack, "itemId" | "itemType">) => getItemName(tRoot, stack.itemId, stack.itemType),
    [tRoot],
  )
  const stacks = useMemo(
    () => objetosStacks(inventory.data, resolveBoxes(config.data), nameOf),
    [inventory.data, config.data, nameOf],
  )
  const filter = useCollectionFilter(stacks, nameOf)

  // Marks are stack keys, so a stack that disappears after a delivery drops out on its own.
  const marked = useMemo(() => {
    const byKey = new Map(stacks.map((s) => [s.key, s]))
    return markedKeys.flatMap((key) => {
      const stack = byKey.get(key)
      return stack && stack.deliverable && stack.remaining > 0 ? [stack] : []
    })
  }, [stacks, markedKeys])
  const markedSet = useMemo(() => new Set(marked.map((s) => s.key)), [marked])

  const toggleMark = (stack: ObjetoStack) =>
    setMarkedKeys((prev) => (prev.includes(stack.key) ? prev.filter((k) => k !== stack.key) : [...prev, stack.key]))

  const toDeliver = stacks.reduce((sum, s) => sum + (s.deliverable ? s.remaining : 0), 0)

  let body: ReactNode

  if (inventory.isLoading || config.isLoading) {
    body = (
      <div role="status" aria-busy="true" className="grid items-start gap-4 arw-1100:grid-cols-[minmax(0,1fr)_21rem]">
        <span className="sr-only">{t("common.loading")}</span>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3.5 arq-699:grid-cols-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[15rem] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl arq-1099:hidden" />
      </div>
    )
  } else if (!uuid) {
    body = (
      <Panel tone="deep">
        <h2 className="font-ar-display text-[18px] font-normal text-ar-ink">{t("coleccion.gate.title")}</h2>
        <p role="status" className="mt-2 font-ar text-[15px] text-ar-dim">
          {t("common.loginRequired")}
        </p>
        <Button variant="accent" size="md" href="/entrar" className="mt-4">
          {t("claim.signIn")}
        </Button>
      </Panel>
    )
  } else if (inventory.isError) {
    body = (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[15px] text-ar-bad">
          {t("common.errorLoading")}
        </p>
        <Button
          variant="neutral"
          size="md"
          className="mt-3"
          icon={<Icon.Reset s={14} />}
          onClick={() => void inventory.refetch()}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  } else {
    body = (
      <>
        <div className="grid items-start gap-4 arw-1100:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0">
            {stacks.length > 0 && (
              <p className="mb-3 font-ar text-[14px] text-ar-dim">
                {t("coleccion.summary", { distinct: stacks.length, units: toDeliver })}
              </p>
            )}

            <CollectionToolbar
              search={filter.search}
              onSearch={filter.onSearch}
              type={filter.type}
              onType={filter.onType}
              rarity={filter.rarity}
              onRarity={filter.onRarity}
            />

            <CollectionGrid
              stacks={filter.paginated}
              matches={filter.filtered.length}
              owned={stacks.length}
              nameOf={nameOf}
              onSelect={setDetail}
              onClear={filter.clear}
              page={filter.page}
              pageCount={filter.pageCount}
              onPrevious={filter.onPrevious}
              onNext={filter.onNext}
              marked={markedSet}
              onToggleMark={toggleMark}
            />
          </div>

          <DeliveryTray
            stacks={marked}
            onRemove={(key) => setMarkedKeys((prev) => prev.filter((k) => k !== key))}
            onSent={() => setMarkedKeys([])}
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
