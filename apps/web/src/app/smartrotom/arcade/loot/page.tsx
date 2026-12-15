"use client"

import { useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import {
  arcadeKeys,
  openLootboxRequest,
  useArcadeInventory,
  useArcadeUuid,
  useLootboxConfig,
} from "../_hooks/queries"
import { useOnline } from "../_hooks/useOnline"
import { boxContents } from "../_utils/album"
import { ownedBoxes, resolveBoxes, totalBoxesOwned } from "../_utils/inventory"
import { ItemDialog, type ItemDialogTarget } from "../_components/ItemDialog"
import { PremiosHeader } from "../_components/PremiosHeader"
import { Button, Icon, Panel, Skeleton } from "../_components/ui"
import { Paytable } from "./_components/Paytable"
import { SlotMachine } from "./_components/SlotMachine"

const SIGN_IN_HREF = "/entrar"

/**
 * Cajas: the slot machine. The page owns the data (config, inventory, the open request and
 * the single inventory refetch after a run); the machine owns what the player sees.
 */
export default function LootPage() {
  const t = useTranslations("arcade")
  const uuid = useArcadeUuid()
  const qc = useQueryClient()
  const online = useOnline()
  const config = useLootboxConfig()
  const inventory = useArcadeInventory()

  const [pickedId, setPickedId] = useState<string | null>(null)
  const [item, setItem] = useState<ItemDialogTarget | null>(null)

  const boxes = resolveBoxes(config.data)
  const owned = ownedBoxes(inventory.data, boxes)
  const total = totalBoxesOwned(owned)
  const box =
    boxes.find((b) => b.id === pickedId) ?? boxes.find((b) => (owned[b.id] ?? 0) > 0) ?? boxes[0]
  const contents = box ? boxContents(box, inventory.data) : null

  let body: ReactNode

  if (!uuid) {
    body = (
      <Panel tone="void" className="max-w-[40rem]">
        <h2 className="font-ar-display text-[20px] font-normal text-ar-ink">{t("cajas.gate.title")}</h2>
        <p className="mb-3 mt-1.5 font-ar text-[15px] text-ar-dim">{t("common.loginRequiredBoxes")}</p>
        <Button variant="accent" size="md" href={SIGN_IN_HREF}>
          {t("claim.signIn")}
        </Button>
      </Panel>
    )
  } else if (config.isLoading || inventory.isLoading) {
    body = (
      <div role="status" className="flex flex-col gap-3.5">
        <span className="sr-only">{t("common.loading")}</span>
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-[166px] rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    )
  } else if (config.isError || inventory.isError || !box || !contents) {
    body = (
      <Panel tone="void" className="max-w-[40rem]">
        <p role="alert" className="font-ar text-[15px] text-ar-bad">
          {t("cajas.loadError")}
        </p>
        <Button
          variant="neutral"
          size="md"
          className="mt-3"
          icon={<Icon.Reset s={14} />}
          onClick={() => {
            void config.refetch()
            void inventory.refetch()
          }}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  } else {
    body = (
      <div className="flex flex-col gap-4">
        {total === 0 && (
          <Panel tone="void">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-ar-display text-[20px] font-normal text-ar-ink">{t("cajas.empty.title")}</h2>
                <p className="mt-1 font-ar text-[15px] text-ar-dim">{t("cajas.empty.body")}</p>
              </div>
              <Button variant="accent" size="md" href="/smartrotom/arcade" icon={<Icon.Home s={14} />}>
                {t("cajas.empty.cta")}
              </Button>
            </div>
          </Panel>
        )}
        <SlotMachine
          boxes={boxes}
          owned={owned}
          box={box}
          contents={contents}
          online={online}
          onSelect={setPickedId}
          onOpenOne={(boxId) => openLootboxRequest(boxId, uuid)}
          // One refetch for the whole run, however it ended.
          onRunEnd={() => void qc.invalidateQueries({ queryKey: arcadeKeys.inventory(uuid) })}
          onItem={setItem}
        >
          <Paytable contents={contents} onItem={setItem} />
        </SlotMachine>
      </div>
    )
  }

  return (
    <>
      <PremiosHeader />
      {body}
      <ItemDialog target={item} onClose={() => setItem(null)} />
    </>
  )
}
