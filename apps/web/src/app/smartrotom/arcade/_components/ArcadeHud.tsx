"use client"

import type { ArcadeStreak } from "@boffmedia/shared"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useBoffSession } from "@/services/useBoffSession"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { useCountdown } from "../_hooks/useCountdown"
import { dayState } from "../_utils/week"
import { Icon, Ring, Skeleton } from "./ui"

export interface ArcadeHudProps {
  streak: ArcadeStreak | undefined
  signedIn: boolean
  loading: boolean
  online: boolean
  /** True while any arcade query is in flight — drives the sync pill. */
  syncing: boolean
  /** The streak failed to load: show no day count, and say the data is not synced. */
  failed: boolean
}

const PIP: Record<ReturnType<typeof dayState>, string> = {
  claimed: "bg-ar-lime",
  today: "bg-ar-cyan",
  locked: "bg-ar-violet/[.28]",
}

/**
 * The persistent player strip: streak ring (a link to Racha), the week as seven
 * pips, the one place the reset countdown lives, and the sync pill. Level, XP
 * and a coin balance do not exist and are not drawn.
 */
export function ArcadeHud({ streak, signedIn, loading, online, syncing, failed }: ArcadeHudProps) {
  const t = useTranslations("arcade")
  const { session } = useBoffSession()
  const resetIn = useCountdown(signedIn ? streak?.nextResetTime : undefined)

  const name = useRotomUsername() ?? session?.user?.username ?? t("hud.trainerFallback")
  // Only a loaded streak has a day; signed out or failed shows "?", never a made-up 0.
  const known = signedIn && !!streak
  const currentDay = known ? (streak?.currentDay ?? 0) : 0
  const totalDays = streak?.totalDays ?? 7
  const claimedToday = streak?.claimedToday ?? false

  const pill = !online
    ? { label: t("hud.offline"), tone: "border-ar-amber/45 text-ar-amber", icon: <Icon.WifiOff s={14} /> }
    : failed
      ? { label: t("hud.failed"), tone: "border-ar-magenta/45 text-ar-magenta-2", icon: <span aria-hidden className="font-ar-display text-[0.8125rem] leading-none">!</span> }
      : syncing
      ? { label: t("hud.syncing"), tone: "border-ar-cyan/40 text-ar-cyan", icon: <Icon.Clock s={14} /> }
        : { label: t("hud.synced"), tone: "border-ar-lime/40 text-ar-lime", icon: <Icon.Check s={14} /> }

  return (
    <header className="ar-hud-bg sticky top-0 z-30 flex sm:col-start-2 sm:row-start-1 items-center gap-3 px-3 py-2 sm:gap-4 sm:px-4 min-[1100px]:gap-[1.125rem] min-[1100px]:px-7 min-[1100px]:py-2.5">
      <Icon.Joystick s={24} className="text-ar-cyan sm:hidden" />

      <Link
        href="/smartrotom/arcade/racha"
        aria-label={
          known
            ? t("hud.streakAria", { current: currentDay, total: totalDays })
            : t("hud.streakAriaSignedOut")
        }
        className="flex items-center gap-3 rounded-[10px] text-left"
      >
        {loading ? (
          <Skeleton className="h-11 w-11 rounded-full" />
        ) : (
          <Ring
            size={44}
            label={known ? currentDay : "?"}
            value={currentDay}
            max={totalDays}
            tone="cyan"
            title={t("hud.streakDay")}
          />
        )}
        <span className="hidden flex-col leading-tight sm:flex">
          <span className="font-ar-mono text-[0.6875rem] font-bold tracking-[0.08em] text-ar-cyan">
            {known ? t("hud.dayOf", { current: currentDay, total: totalDays }) : t("hud.streakDay")}
          </span>
          <span className="text-sm font-semibold text-ar-ink">{name}</span>
        </span>
      </Link>

      <div aria-hidden className="hidden gap-1 min-[1100px]:flex">
        {Array.from({ length: totalDays }, (_, i) => (
          <span
            key={i}
            className={cn("h-2 w-[1.375rem] rounded-sm", PIP[dayState(i + 1, currentDay, claimedToday)])}
          />
        ))}
      </div>

      <span className="flex-1" />

      {resetIn && (
        <span className="inline-flex items-center gap-1.5 font-ar-mono text-[0.6875rem] font-bold tabular-nums text-ar-amber sm:text-xs">
          <Icon.Clock s={14} />
          {t("hud.resetsIn", { resetIn })}
        </span>
      )}

      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border bg-black/35 px-2 py-1.5 font-ar-mono text-[0.6875rem] sm:px-2.5",
          pill.tone,
        )}
      >
        <span aria-hidden className="inline-flex">
          {pill.icon}
        </span>
        <span className="sr-only sm:not-sr-only">{pill.label}</span>
      </span>
    </header>
  )
}
