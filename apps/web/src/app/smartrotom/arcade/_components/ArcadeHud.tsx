"use client"

import type { ArcadeStreak } from "@boffmedia/shared"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useBoffSession } from "@/services/useBoffSession"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { useCountdown } from "../_hooks/useCountdown"
import { Icon, Led } from "./ui"

export interface ArcadeHudProps {
  streak: ArcadeStreak | undefined
  signedIn: boolean
  online: boolean
  /** True while any arcade query is in flight: drives the sync pill. */
  syncing: boolean
  /** One of the shell's queries failed to load. */
  failed: boolean
}

/**
 * The persistent player strip in the marquee bar: the day's prize as a LED (a link to Hoy),
 * the one place the reset countdown lives, the sync pill and the player's name. Level, XP
 * and a coin balance do not exist and are not drawn.
 */
export function ArcadeHud({ streak, signedIn, online, syncing, failed }: ArcadeHudProps) {
  const t = useTranslations("arcade")
  const { session } = useBoffSession()
  const resetIn = useCountdown(signedIn ? streak?.nextResetTime : undefined)

  const name = useRotomUsername() ?? session?.user?.username ?? t("hud.trainerFallback")
  // Only a loaded streak has a day; signed out or failed shows "-", never a made-up 0.
  const known = signedIn && !!streak
  const currentDay = known ? (streak?.currentDay ?? 0) : 0
  const totalDays = streak?.totalDays ?? 7
  const claimedToday = streak?.claimedToday ?? false

  const pill = !online
    ? { label: t("hud.offline"), tone: "border-ar-acc/60 text-ar-acc", icon: <Icon.WifiOff s={14} /> }
    : failed
      ? { label: t("hud.failed"), tone: "border-ar-bad/60 text-ar-bad", icon: <span aria-hidden className="font-ar-display text-[13px] leading-none">!</span> }
      : syncing
        ? { label: t("hud.syncing"), tone: "border-ar-line text-ar-ink-dim", icon: <Icon.Clock s={14} /> }
        : { label: t("hud.synced"), tone: "border-ar-ok/60 text-ar-ok", icon: <Icon.Check s={14} /> }

  return (
    <header className="relative z-[1] flex items-center gap-3 px-5 py-2 [grid-area:hud] arq-699:gap-2 arq-699:px-3">
      <Link
        href="/smartrotom/arcade"
        aria-label={
          known
            ? t("hud.prizeAria", {
                current: currentDay,
                total: totalDays,
                state: claimedToday ? t("hud.prizeCollected") : t("hud.prizePending"),
              })
            : t("hud.prizeAriaSignedOut")
        }
        className="inline-flex items-center rounded-lg"
      >
        <Led label={t("hud.prize")} size="sm" value={known ? `${currentDay}/${totalDays}` : `-/${totalDays}`} />
      </Link>

      {resetIn && (
        <span className="font-ar-mono text-[12px] tabular-nums text-ar-ink-dim arq-699:hidden">
          {t("hud.resetsIn", { resetIn })}
        </span>
      )}

      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border-2 bg-black/35 px-2 py-1 font-ar text-[12px] font-bold",
          pill.tone,
        )}
      >
        <span aria-hidden className="inline-flex">
          {pill.icon}
        </span>
        <span className="arq-699:sr-only">{pill.label}</span>
      </span>

      <span className="truncate font-ar text-[14px] font-bold text-ar-ink arq-699:hidden">{name}</span>
    </header>
  )
}
