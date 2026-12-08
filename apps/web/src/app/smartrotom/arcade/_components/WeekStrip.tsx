"use client"

import type { DailyRewardItem } from "@boffmedia/shared"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { rewardView } from "../_utils/rewards"
import { srKey, weekTileState, type WeekTileState } from "../_utils/week"
import { Icon } from "./ui"

export interface WeekStripProps {
  rewards: DailyRewardItem[]
  currentDay: number
  claimedToday: boolean
  /** `lg` is the Racha page: bigger tiles with the reward name written out. */
  size?: "sm" | "lg"
}

const TILE: Record<WeekTileState, string> = {
  claimed: "border-ar-lime/45 text-ar-lime",
  today: "border-ar-cyan text-ar-cyan shadow-[0_0_16px_rgb(var(--ar-cyan)/.4)]",
  pending: "border-ar-violet/25 text-ar-ink-muted",
}

/**
 * Seven tiles, one per day. A claimed day shows a check, any other shows the
 * reward's glyph. HOY is a badge and a glow, never a pulse. The state is also
 * written out for screen readers, because the colour alone says nothing.
 */
export function WeekStrip({ rewards, currentDay, claimedToday, size = "sm" }: WeekStripProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const lg = size === "lg"

  return (
    <ol
      aria-label={t("week.ariaLabel")}
      className={cn("grid gap-1 sm:gap-2", lg ? "grid-cols-4 sm:grid-cols-7 sm:gap-3" : "grid-cols-7")}
    >
      {rewards.map((reward) => {
        const state = weekTileState(reward.day, currentDay, claimedToday)
        const view = rewardView(reward, t, tRoot, lg ? 44 : 16)
        const day = t("common.day", { day: reward.day })
        return (
          <li
            key={reward.day}
            title={view.label}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg border bg-[rgb(10_5_36/.75)] font-ar-mono text-[0.6875rem] font-bold",
              lg ? "min-h-[8.75rem] flex-col justify-between p-3 text-center" : "min-h-[2.375rem] px-1",
              TILE[state],
            )}
          >
            {lg && <span aria-hidden>{day}</span>}
            {state === "claimed" ? (
              <Icon.Check s={lg ? 28 : 16} />
            ) : (
              <span aria-hidden className={cn("inline-flex items-center justify-center", lg && "h-[3.75rem]")}>
                {view.art}
              </span>
            )}
            {lg ? (
              <span aria-hidden className="max-w-full truncate font-normal text-ar-ink-dim">
                {view.label}
              </span>
            ) : (
              <span aria-hidden className="hidden whitespace-nowrap sm:inline">
                {day}
              </span>
            )}
            {state === "today" && (
              // The compact strip only has room for the badge on wide screens; the cyan
              // border already marks today, and the sr-only line says it.
              <span
                aria-hidden
                className={cn(
                  "hidden font-ar-display text-[0.6875rem] font-normal text-ar-cyan",
                  lg ? "sm:inline" : "min-[1100px]:inline",
                )}
              >
                {t("week.todayBadge")}
              </span>
            )}
            <span className="sr-only">
              {day}: {view.label}, {t(srKey(state))}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
