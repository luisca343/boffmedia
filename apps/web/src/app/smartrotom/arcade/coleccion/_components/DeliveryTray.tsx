"use client"

import { useEffect, useId, useState } from "react"
import { useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { userMessageFrom } from "@/services/boffAPI"
import { cn } from "@/lib/utils"
import { useClaimItems } from "../../_hooks/queries"
import { useOnline } from "../../_hooks/useOnline"
import { useToast } from "../../_hooks/useToast"
import { deliveryIds, type ObjetoStack } from "../../_utils/inventory"
import { levelOf } from "../../_utils/album"
import { artKindOf, ItemArt } from "../../_components/ItemArt"
import { Button, Icon, Panel } from "../../_components/ui"
import { DeliveryHistory } from "./DeliveryHistory"

export interface DeliveryTrayProps {
  /** The marked stacks, in the order they were marked. */
  stacks: ObjetoStack[]
  onRemove: (key: string) => void
  /** The delivery went through: the page clears its marks. */
  onSent: () => void
}

type TrayTab = "pend" | "hist"

/** A Minecraft chest is 27 slots; a stack is 64 of one item. */
const STACK = 64
const CHEST_SLOTS = 27

/**
 * The delivery tray: Por entregar (what is marked, ready to send) and Historial (what was
 * sent). A column on the right from 1100px; below that a bar stuck to the bottom of the
 * screen, one row until opened. Sending calls `darCaja("arcade", ids)` once with the id of
 * every underlying row of every marked stack; the mod asks the backend what the ids are, so
 * the page never names a reward.
 */
export function DeliveryTray({ stacks, onRemove, onSent }: DeliveryTrayProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const toast = useToast()
  const claim = useClaimItems()
  const online = useOnline()
  const hintId = useId()
  const bodyId = useId()
  const [tab, setTab] = useState<TrayTab>("pend")
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState(false)
  // `window.mcefQuery` only exists inside the Minecraft browser, so it can only be probed
  // after mount: reading it during render would desync hydration.
  const [inGame, setInGame] = useState<boolean | null>(null)
  useEffect(() => setInGame(isMinecraft()), [])

  const units = stacks.reduce((sum, s) => sum + s.remaining, 0)
  const pokemon = stacks.filter((s) => s.itemType === "pokemon").reduce((sum, s) => sum + s.remaining, 0)
  const slots = stacks
    .filter((s) => s.itemType !== "pokemon")
    .reduce((sum, s) => sum + Math.ceil(s.remaining / STACK), 0)
  const chests = Math.ceil(slots / CHEST_SLOTS)

  const outside = inGame === false
  const hint = !online ? t("tray.offlineHint") : outside ? t("tray.onlyMinecraftHint") : null
  const canSend = stacks.length > 0 && inGame === true && online && !claim.isPending
  const label = claim.isPending
    ? t("tray.sending")
    : !online
      ? t("tray.offline")
      : outside
        ? t("tray.onlyMinecraft")
        : t("tray.send")

  const send = async () => {
    if (!canSend) return
    setFailed(false)
    try {
      // DAR_CAJA answers ok or fails; the mod has no queued state.
      await claim.mutateAsync(deliveryIds(stacks))
      onSent()
      toast.show(t("toast.delivered"))
      setTab("hist")
    } catch {
      // The marks stay; `failed` shows the message under the tray.
      setFailed(true)
    }
  }

  const sendButton = (
    <Button
      variant="accent"
      size="md"
      onClick={() => void send()}
      loading={claim.isPending}
      disabled={!canSend}
      aria-describedby={hint ? hintId : undefined}
      className="shrink-0"
    >
      {label}
    </Button>
  )

  return (
    <aside
      aria-label={t("tray.ariaLabel")}
      className="sticky bottom-[calc(var(--ar-tabbar-h)+10px)] z-30 arw-1100:bottom-auto arw-1100:top-2"
    >
      <Panel tone="deep" tight clip={false} className="shadow-[0_-8px_30px_-10px_rgb(0_0_0/.8)]">
        {/* Below 1100 the tray is this one row until it is opened. */}
        <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 arw-1100:hidden">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-11 min-w-0 items-center gap-2 whitespace-nowrap rounded-lg px-1 font-ar text-[14px] font-bold text-ar-ink"
          >
            {t("tray.pending")}
            <em className="rounded-md bg-ar-bg-3 px-1.5 font-ar-mono text-[12px] not-italic text-ar-acc">{units}</em>
            <Icon.Chevron s={14} dir={expanded ? "down" : "up"} />
          </button>
          {!expanded && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab("hist")
                  setExpanded(true)
                }}
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-1 font-ar text-[14px] font-bold text-ar-dim hover:text-ar-ink"
              >
                {t("tray.historyTab")}
              </button>
              {sendButton}
            </>
          )}
        </div>

        <div id={bodyId} className={cn(expanded ? "mt-2.5 block" : "hidden arw-1100:block")}>
          <div role="tablist" aria-label={t("tray.tabsLabel")} className="mb-2.5 flex gap-1 border-b-2 border-ar-line">
            {(["pend", "hist"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "-mb-0.5 inline-flex min-h-11 items-center gap-1.5 border-b-[3px] px-3 font-ar text-[15px] font-bold",
                  tab === id ? "border-ar-acc text-ar-ink" : "border-transparent text-ar-dim hover:text-ar-ink",
                )}
              >
                {id === "pend" ? t("tray.pending") : t("tray.historyTab")}
                {id === "pend" && <em className="font-ar-mono text-[12px] not-italic">{units}</em>}
              </button>
            ))}
          </div>

          {tab === "pend" ? (
            <div className="flex flex-col gap-2.5">
              {stacks.length === 0 && <p className="py-2 font-ar text-[14px] text-ar-dim">{t("tray.empty")}</p>}

              {stacks.length > 0 && (
                <ul className="ar-scroll max-h-[min(22rem,40dvh)] divide-y divide-ar-line overflow-y-auto">
                  {stacks.map((stack) => {
                    const name = getItemName(tRoot, stack.itemId, stack.itemType)
                    return (
                      <li
                        key={stack.key}
                        className="ar-rar flex min-w-0 items-center gap-2.5 py-2"
                        data-r={levelOf(stack.rarity)}
                      >
                        <span
                          aria-hidden
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-md border-2 border-[color:rgb(var(--ar-rc))] bg-ar-screen"
                        >
                          <ItemArt kind={artKindOf(stack.itemType)} itemId={stack.itemData || stack.itemId} size={24} />
                        </span>
                        <b className="min-w-0 flex-1 truncate font-ar text-[14px] text-ar-ink">{name}</b>
                        <span className="shrink-0 rounded-md bg-ar-bg-3 px-1.5 font-ar-mono text-[13px] font-bold tabular-nums text-ar-acc">
                          ×{stack.remaining}
                        </span>
                        <Button
                          variant="neutral"
                          size="md"
                          iconOnly
                          onClick={() => onRemove(stack.key)}
                          aria-label={t("tray.remove", { name })}
                          className="shrink-0"
                        >
                          <Icon.X s={14} />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}

              {stacks.length > 0 && (slots > 0 || pokemon > 0) && (
                <div className="flex flex-col gap-0.5 font-ar text-[14px] text-ar-ink">
                  {slots > 0 && <p>{t("tray.slots", { slots, chests })}</p>}
                  {pokemon > 0 && <p>{t("tray.pokemon", { count: pokemon })}</p>}
                </div>
              )}

              {sendButton}
            </div>
          ) : (
            <DeliveryHistory />
          )}
        </div>

        {/* Below 1100 the explanation shows only once the bar is opened. */}
        {hint && (
          <p id={hintId} className={cn("mt-2 font-ar text-[13px] text-ar-dim", !expanded && "hidden arw-1100:block")}>
            {hint}
          </p>
        )}

        {failed && (
          <p role="alert" className="mt-2 rounded-lg border-2 border-ar-bad/60 p-2.5 font-ar text-[13px] text-ar-bad">
            {userMessageFrom(claim.error, t("tray.error"))}
          </p>
        )}
      </Panel>
    </aside>
  )
}
