"use client"

import { useEffect, useId, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import type { ArcadeInventoryItem } from "@boffmedia/shared"
import { getItemName } from "@/lib/intlUtils"
import { ItemImage } from "@/lib/ItemImage"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { userMessageFrom } from "@/services/boffAPI"
import { cn } from "@/lib/utils"
import { useClaimItems } from "../../_hooks/queries"
import { useToast } from "../../_hooks/useToast"
import { remaining } from "../../_utils/inventory"
import { raritySkin } from "../../_utils/rarity"
import { Button, Icon, Panel } from "../../_components/ui"

export interface DeliveryTrayProps {
  /** The marked items, in the order they were marked. */
  items: ArcadeInventoryItem[]
  onRemove: (id: number) => void
  /** The delivery went through: the page clears its marks. */
  onSent: () => void
}

/** A Minecraft chest is 27 slots; a stack is 64 of one item. */
const STACK = 64
const CHEST_SLOTS = 27

/** Chests are physical containers — they cannot be posted back into the game. */
export const isDeliverable = (item: ArcadeInventoryItem) => !item.itemId.toLowerCase().includes("chest")

/**
 * What the player marked, ready to send. One column on the right from 1100px;
 * below that a bar stuck to the bottom of the screen, collapsed to a count and
 * the send button on phone. Sending calls `darCaja("arcade", ids)` once — the
 * mod asks the backend what the ids are, so the page never names a reward.
 */
export function DeliveryTray({ items, onRemove, onSent }: DeliveryTrayProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const toast = useToast()
  const claim = useClaimItems()
  const hintId = useId()
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState(false)
  // `window.mcefQuery` only exists inside the Minecraft browser, so it can only be
  // probed after mount — reading it during render would desync hydration.
  const [inGame, setInGame] = useState<boolean | null>(null)
  useEffect(() => setInGame(isMinecraft()), [])

  const pokemon = items.filter((i) => i.itemType === "pokemon")
  const regular = items.filter((i) => i.itemType !== "pokemon")

  const chests = useMemo(() => {
    const slots = regular.reduce((sum, item) => sum + Math.ceil(Math.max(1, remaining(item)) / STACK), 0)
    return { slots, chests: Math.ceil(slots / CHEST_SLOTS) }
  }, [regular])

  const outside = inGame === false
  const canSend = items.length > 0 && inGame === true && !claim.isPending

  const send = async () => {
    if (!canSend) return
    setFailed(false)
    try {
      // DAR_CAJA answers ok or fails; the mod has no queued state.
      await claim.mutateAsync(items)
      onSent()
      toast.show(t("toast.delivered"))
    } catch {
      // The marks stay; `failed` shows the message under the list.
      setFailed(true)
    }
  }

  return (
    <aside
      aria-label={t("tray.ariaLabel")}
      className={cn(
        "z-30 sticky bottom-[10px] max-sm:bottom-[calc(var(--ar-tabbar-h)+10px)]",
        "min-[1100px]:bottom-auto min-[1100px]:top-6",
        items.length === 0 && "max-[1099px]:hidden",
      )}
    >
      <Panel tone="deep" tight className="border-ar-amber/35 shadow-[0_-8px_30px_-10px_rgb(0_0_0/.8)]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="font-ar-display text-[0.75rem] text-ar-amber">
              {t("tray.marked", { count: items.length })}
            </span>
            {items.length > 0 && (
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={listId}
                onClick={() => setExpanded((v) => !v)}
                className="ar-lift inline-flex h-8 items-center gap-1 rounded-md px-2 font-ar text-[0.75rem] font-semibold text-ar-cyan underline-offset-2 hover:underline min-[1100px]:hidden"
              >
                {expanded ? t("tray.hideList") : t("tray.viewList")}
                <Icon.Chevron s={12} dir={expanded ? "up" : "down"} />
              </button>
            )}
          </div>

          <Button
            variant="amber"
            size="sm"
            icon={<Icon.Sparkle s={12} />}
            onClick={() => void send()}
            loading={claim.isPending}
            disabled={!canSend}
            aria-describedby={outside ? hintId : undefined}
          >
            {outside ? t("tray.onlyMinecraft") : claim.isPending ? t("tray.sending") : t("tray.send")}
          </Button>
        </div>

        {items.length === 0 && (
          <p className="mt-2.5 font-ar text-[0.8125rem] leading-relaxed text-ar-ink-dim">{t("tray.empty")}</p>
        )}

        {/* Below 1100 (phone and the 854x432 / 960x540 game window) the tray stays one
            bar until asked, so it never covers half the collection (SL2-S13/S14). */}
        {items.length > 0 && (
          <div id={listId} className={cn("mt-2.5", expanded ? "block" : "hidden min-[1100px]:block")}>
            <ul className="ar-scroll max-h-[6rem] space-y-1.5 overflow-y-auto min-[1100px]:max-h-[22rem]">
              {items.map((item) => {
                const skin = raritySkin(item.rarity)
                const name = getItemName(tRoot, item.itemId, item.itemType)
                return (
                  <li
                    key={item.id}
                    className="flex min-w-0 items-center gap-2.5 rounded-lg border px-2 py-1"
                    style={{ borderColor: skin.bd, background: skin.bg }}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-md">
                      <ItemImage type={item.itemType} itemId={item.itemData || item.itemId} size={28} />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-ar text-[0.8125rem] font-semibold text-ar-ink">
                      {name}
                    </span>
                    <span className="shrink-0 font-ar-mono text-[0.75rem] font-bold tabular-nums text-ar-amber">
                      ×{remaining(item)}
                    </span>
                    <Button
                      variant="neutral"
                      size="sm"
                      iconOnly
                      onClick={() => onRemove(item.id)}
                      aria-label={t("tray.remove", { name })}
                      className="shrink-0 text-ar-ink-dim hover:text-ar-ink"
                    >
                      <Icon.X s={12} />
                    </Button>
                  </li>
                )
              })}
            </ul>

            <div className="mt-2 space-y-1 font-ar text-[0.75rem] leading-relaxed text-ar-ink-dim">
              {regular.length > 0 && (
                <p>
                  {t.rich("tray.slots", {
                    slots: chests.slots,
                    chests: chests.chests,
                    b: (chunks) => <b className="text-ar-ink">{chunks}</b>,
                    c: (chunks) => <b className="text-ar-amber">{chunks}</b>,
                  })}
                </p>
              )}
              {pokemon.length > 0 && <p>{t("tray.pokemon", { count: pokemon.length })}</p>}
            </div>
          </div>
        )}

        {outside && (
          <p id={hintId} className="mt-2 font-ar text-[0.75rem] leading-relaxed text-ar-amber">
            {t("tray.onlyMinecraftHint")}
          </p>
        )}

        {failed && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-ar-danger/40 bg-ar-danger/[.08] p-2.5 font-ar text-[0.75rem] leading-relaxed text-ar-danger"
          >
            {userMessageFrom(claim.error, t("tray.error"))}
          </p>
        )}
      </Panel>
    </aside>
  )
}
