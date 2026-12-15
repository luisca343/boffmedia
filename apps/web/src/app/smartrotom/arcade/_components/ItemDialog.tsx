"use client"

import { useFormatter, useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { useArcadeInventory, useLootboxConfig } from "../_hooks/queries"
import { boxContents, levelOf, pctFormat } from "../_utils/album"
import { resolveBoxes } from "../_utils/inventory"
import { artKindOf, ItemArt } from "./ItemArt"
import { Button, Modal } from "./ui"

/** What the dialog needs to know about an item: where it is shown from does not matter. */
export interface ItemDialogTarget {
  id: string
  type: string
  data?: string
  rarity: string
}

export interface ItemDialogProps {
  target: ItemDialogTarget | null
  onClose: () => void
}

/**
 * One item, from anywhere it appears: its art, rarity, which box it comes from, the odds in
 * that box («Premio fijo» when no box gives it, the daily prize) and how many the player has.
 * Everything is read from the cached config and inventory, so callers pass only the item.
 */
export function ItemDialog({ target, onClose }: ItemDialogProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const format = useFormatter()
  const config = useLootboxConfig()
  const inventory = useArcadeInventory()
  if (!target) return null

  const level = levelOf(target.rarity)
  const home = resolveBoxes(config.data).find((b) => b.items.some((i) => i.id === target.id))
  const pct = home ? boxContents(home, inventory.data).items.find((i) => i.id === target.id)?.pct : undefined
  const entries = (inventory.data?.items ?? []).filter((i) => i.itemId === target.id)
  const have = entries.reduce((sum, i) => sum + Math.max(0, i.amount), 0)
  const delivered = entries.reduce((sum, i) => sum + Math.max(0, i.used || 0), 0)
  const origin = home
    ? home.name
    : entries.some((i) => i.sourceType === "mina")
      ? t("dialog.originMina")
      : t("dialog.originDaily")

  const rows: [string, string][] = [
    [t("dialog.origin"), origin],
    [t("dialog.odds"), pct === undefined ? t("dialog.fixed") : t("dialog.perBox", { pct: format.number(pct / 100, pctFormat(pct)) })],
  ]
  if (have > 0) {
    rows.push([t("dialog.quantity"), `×${have}`], [t("dialog.delivered"), String(delivered)])
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      kicker={t(`rarity.${target.rarity}`)}
      title={getItemName(tRoot, target.id, target.type)}
      footer={
        <Button variant="neutral" size="md" onClick={onClose}>
          {t("common.close")}
        </Button>
      }
    >
      <div
        className="ar-rar mx-auto mb-4 grid h-[72px] w-[72px] place-items-center rounded-xl border-2 border-[color:rgb(var(--ar-rc))] bg-ar-screen"
        data-r={level}
      >
        <ItemArt kind={artKindOf(target.type)} itemId={target.data || target.id} size={44} />
      </div>
      <dl className="grid">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-t border-ar-line py-2.5">
            <dt className="text-ar-dim">{label}</dt>
            <dd className="text-right font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {have === 0 && <p className="mt-2 text-ar-dim">{t("dialog.missing")}</p>}
    </Modal>
  )
}
