"use client"

import { useTranslations } from "next-intl"
import type { ArcadeInventoryItem } from "@boffmedia/shared"
import { ItemImage } from "@/lib/ItemImage"
import { cn } from "@/lib/utils"
import { remaining } from "../../_utils/inventory"
import { raritySkin } from "../../_utils/rarity"
import { Icon } from "../../_components/ui"

export interface ItemTileProps {
  item: ArcadeInventoryItem
  name: string
  onClick: () => void
  /** Marked for delivery. Only meaningful when `onToggleMark` is given. */
  marked?: boolean
  /** Omit for an item that cannot be sent to the game (no mark control is drawn). */
  onToggleMark?: () => void
}

/** One item in the collection grid, skinned by its rarity (data-driven → inline). */
export function ItemTile({ item, name, onClick, marked = false, onToggleMark }: ItemTileProps) {
  const t = useTranslations("arcade")
  const skin = raritySkin(item.rarity)
  const count = remaining(item)

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClick}
        className={cn("ar-lift relative block h-full w-full rounded-[10px] border p-3 text-left", marked && "ring-2 ring-ar-amber")}
        style={{
          background: `linear-gradient(180deg, ${skin.bg}, rgba(0,0,0,0.55))`,
          borderColor: marked ? "rgb(var(--ar-amber))" : skin.bd,
        }}
      >
        <div
          className="mb-2 grid aspect-square w-full place-items-center overflow-hidden rounded-lg border"
          style={{
            background: `radial-gradient(60% 60% at 50% 40%, ${skin.fg}33, transparent 70%)`,
            borderColor: skin.bd,
          }}
        >
          <ItemImage type={item.itemType} itemId={item.itemData || item.itemId} size={56} />
        </div>

        <div
          className="mb-1 font-ar-display text-[0.6875rem] uppercase tracking-[0.12em]"
          style={{ color: skin.fg }}
        >
          {t(skin.nameKey)}
        </div>
        <div className="line-clamp-2 min-h-[1.75rem] font-ar-mono text-[0.6875rem] font-semibold leading-tight text-ar-ink">
          {name}
        </div>

        {count > 1 && (
          <span className="absolute right-1.5 top-1.5 rounded border border-white/10 bg-black/70 px-1.5 py-0.5 font-ar-display text-[0.6875rem] text-ar-amber">
            ×{count}
          </span>
        )}
      </button>

      {onToggleMark && (
        <button
          type="button"
          aria-pressed={marked}
          aria-label={t("tray.markItem", { name })}
          onClick={onToggleMark}
          className={cn(
            "ar-lift absolute left-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-md border",
            marked
              ? "border-ar-amber bg-ar-amber text-ar-on-accent"
              : "border-white/25 bg-black/70 text-transparent hover:border-ar-amber/70",
          )}
        >
          <Icon.Check s={14} />
        </button>
      )}
    </div>
  )
}
