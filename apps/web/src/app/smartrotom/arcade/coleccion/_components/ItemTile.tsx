"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { ObjetoStack } from "../../_utils/inventory"
import { levelOf } from "../../_utils/album"
import { artKindOf, ItemArt } from "../../_components/ItemArt"

export interface ItemTileProps {
  stack: ObjetoStack
  name: string
  onClick: () => void
  /** The whole stack is marked for delivery. */
  marked?: boolean
  /** Omit for a stack that cannot go to the game (a chest, or nothing left to deliver). */
  onToggleMark?: () => void
}

/**
 * One stack in Objetos: the art in the dark window, the name, its rarity and how many the
 * player ever got, and what is left to deliver. A delivered-out stack stays listed but dim.
 * The mark button under it is a whole-stack toggle: delivery works on rows, not units.
 */
export function ItemTile({ stack, name, onClick, marked = false, onToggleMark }: ItemTileProps) {
  const t = useTranslations("arcade")
  const spent = stack.remaining === 0

  return (
    <div
      className={cn(
        "ar-rar flex h-full min-w-0 flex-col overflow-hidden rounded-xl border-2 bg-ar-bg-2",
        marked ? "border-ar-acc" : "border-ar-line",
      )}
      data-r={levelOf(stack.rarity)}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-11 flex-1 flex-col items-center gap-1 p-2.5 text-center hover:bg-ar-hover"
      >
        <span
          aria-hidden
          className={cn(
            "grid h-[84px] w-full place-items-center rounded-lg border-2 border-[color:rgb(var(--ar-rc))] bg-ar-screen",
            spent && "opacity-45",
          )}
        >
          <ItemArt kind={artKindOf(stack.itemType)} itemId={stack.itemData || stack.itemId} size={52} />
        </span>
        <b className="line-clamp-2 min-h-[2.4em] font-ar text-[14px] leading-tight text-ar-ink">{name}</b>
        <small className="font-ar-mono text-[11.5px] text-[color:rgb(var(--ar-rc))]">
          {t(`rarity.${stack.rarity}`)} · ×{stack.total}
        </small>
        <em className={cn("font-ar text-[12.5px] not-italic", spent ? "text-ar-dim" : "text-ar-ink")}>
          {spent ? t("objetos.allDelivered") : t("objetos.toDeliver", { count: stack.remaining })}
        </em>
      </button>

      {onToggleMark && (
        <button
          type="button"
          aria-pressed={marked}
          aria-label={t("objetos.markAria", { name })}
          onClick={onToggleMark}
          className={cn(
            "min-h-11 border-t-2 font-ar text-[14px] font-bold",
            marked
              ? "border-ar-acc bg-ar-acc text-ar-acc-ink"
              : "border-ar-line bg-ar-bg-3 text-ar-ink hover:bg-ar-hover",
          )}
        >
          {marked ? t("objetos.marked") : t("objetos.mark")}
        </button>
      )}
    </div>
  )
}
