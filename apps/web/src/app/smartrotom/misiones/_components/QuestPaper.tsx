"use client"

import type { CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { NPC, QuestData, SealState } from "../_types"
import { spriteName } from "../_utils/items"
import { PAPER_CLASS, paperType } from "../_utils/paper"
import { questProgress, tiltFor } from "../_utils/quests"
import { SEAL_LABEL_KEY, SEAL_INK, normalizeStatus, sealOf } from "../_utils/status"
import { Seal } from "./Seal"
import { ItemSprite } from "./ItemSprite"
import { NpcPortrait } from "./NpcPortrait"

/**
 * Which pin holds each seal's paper. Gold is kept for the one quest pinned to En ruta
 * (`tracked`), because the board's key says so; every other paper takes its state's pin.
 */
const PIN_CLASS: Record<SealState, string> = {
  active: "ms-pin-rojo",
  ready: "ms-pin-rojo",
  available: "ms-pin-rojo",
  completed: "ms-pin-azul",
  locked: "ms-pin-hierro",
  failed: "ms-pin-hierro",
}

/**
 * One quest, hung on the cork as the paper its state calls for. The outer
 * button is what takes focus and carries the tilt and the shadow; the inner
 * body is what the paper shapes clip, so the focus ring is never cut off.
 */
export function QuestPaper({
  quest,
  giver,
  missing = 0,
  selected,
  tracked = false,
  onOpen,
}: {
  quest: QuestData
  giver?: NPC
  /** What a sealed quest still lacks (`missingFor(...).length`); shown only on sealed envelopes. */
  missing?: number
  selected?: boolean
  /** The quest pinned to En ruta: it takes the gold pin the board's key explains. */
  tracked?: boolean
  onOpen: () => void
}) {
  const t = useTranslations("misiones.questPaper")
  const tMain = useTranslations("misiones")

  const status = normalizeStatus(quest)
  const seal = sealOf(quest)
  const type = paperType(quest)
  const progress = questProgress(quest)
  const level = quest.requirements?.requiredLevel ?? 0
  const rewards = quest.rewards ?? []
  const sealName = tMain(SEAL_LABEL_KEY[seal])
  const pinnedNote = tracked ? `, ${t("pinned")}` : ""
  const showProgress = progress.total > 0 && (status === "ACTIVE" || status === "AVAILABLE")

  return (
    <button
      type="button"
      className={cn(PAPER_CLASS[type], selected && "ms-sel-oro")}
      style={{ "--r": `${tiltFor(quest.id).toFixed(2)}deg` } as CSSProperties}
      aria-label={`${quest.name} — ${sealName}${pinnedNote}`}
      onClick={onOpen}
    >
      <span aria-hidden className={cn("ms-pin-c", tracked ? "ms-pin-oro" : PIN_CLASS[seal])} />
      <span className="ms-pp-b min-h-[10.5rem] gap-1.5">
        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <Seal state={seal} size={26} label />
          <span className="flex items-center gap-1.5">
            {quest.repeatable && <span className="ms-req">{t("repeatable")}</span>}
            {level > 0 && <span className="ms-req">{t("level", { level })}</span>}
          </span>
        </span>

        <h3 className="text-[20px] font-semibold leading-[1.1] text-ms-ink-1">{quest.name}</h3>

        {giver && (
          <span className="flex items-center gap-2 text-[15px] text-ms-ink-3">
            {giver.skin ? <NpcPortrait skin={giver.skin} size={24} /> : null}
            <span className="min-w-0 truncate">{giver.name}</span>
          </span>
        )}

        {showProgress && (
          <span className="text-[15px] font-semibold text-ms-ink-2">{t("objectives", { done: progress.done, total: progress.total })}</span>
        )}

        {status === "LOCKED" && missing > 0 && (
          <span className="text-[15px] font-semibold" style={{ color: SEAL_INK.locked }}>
            {t("missingCount", { count: missing })}
          </span>
        )}

        {rewards.length > 0 && (
          <span className="mt-auto flex items-center gap-1 pt-1" aria-hidden>
            {rewards.slice(0, 3).map((reward) => (
              <ItemSprite key={reward.item} name={spriteName(reward.item)} size={24} glyph="" />
            ))}
            {rewards.length > 3 && <span className="text-[15px] font-semibold text-ms-ink-3">+{rewards.length - 3}</span>}
          </span>
        )}

        {status === "FAILED" && type === "aged" && (
          <span
            aria-hidden
            className="ms-estampa text-[#A32B12]"
            style={{ right: 8, bottom: 30, "--r": "-9deg" } as CSSProperties}
          >
            {tMain("status.failed")}
          </span>
        )}
      </span>
    </button>
  )
}
