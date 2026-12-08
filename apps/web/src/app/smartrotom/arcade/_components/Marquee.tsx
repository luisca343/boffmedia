"use client"

import { useTranslations } from "next-intl"
import { useArcadeStreak, useRewardsBanner } from "../_hooks/queries"
import { useStreakClaim } from "../_hooks/useStreakClaim"
import { rewardView } from "../_utils/rewards"
import { WeekStrip } from "./WeekStrip"
import { Button, ClaimCelebration, Icon, Skeleton } from "./ui"

/** The id the first step of the tracker focuses. */
export const CLAIM_BUTTON_ID = "arcade-claim"

const SIGN_IN_HREF = "/entrar"

/**
 * The lit sign over the machines: today's day of seven, the reward, the one
 * claim button on Hoy, and the week as seven tiles. Signed out it reads
 * "DÍA ? de 7" with a sign-in action in the button's place.
 */
export function Marquee() {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const streak = useArcadeStreak()
  const banner = useRewardsBanner()
  const claim = useStreakClaim()

  const rewards = banner.data?.rewards ?? []
  const currentDay = claim.signedIn ? Math.max(1, streak.data?.currentDay ?? 1) : 0
  const totalDays = streak.data?.totalDays ?? 7
  const today = rewards.find((r) => r.day === currentDay)
  const tomorrow = rewards.find((r) => r.day === currentDay + 1)
  const todayLabel = today ? rewardView(today, t, tRoot, 18) : null
  const tomorrowLabel = tomorrow ? rewardView(tomorrow, t, tRoot, 18).label : null

  if ((claim.signedIn && streak.isLoading) || banner.isLoading) {
    return (
      <div role="status" className="space-y-2">
        <span className="sr-only">{t("marquee.loading")}</span>
        <Skeleton className="h-[9.5rem] rounded-[14px] min-[1100px]:h-[14rem]" />
      </div>
    )
  }

  const label =
    claim.state === "pending"
      ? t("marquee.claiming")
      : claim.state === "offline"
        ? t("marquee.offlineButton")
        : t("marquee.claim", { day: currentDay })

  return (
    <section
      aria-label={t("marquee.ariaLabel")}
      className="relative overflow-hidden rounded-[14px] border border-ar-cyan/45 bg-[linear-gradient(180deg,#1a0e3d_0%,#0c0628_100%)] shadow-[0_0_0_1px_rgb(var(--ar-violet)/.25),0_0_42px_rgb(var(--ar-cyan)/.16),inset_0_0_60px_rgb(var(--ar-violet)/.16)]"
    >
      <div aria-hidden className="ar-bulbs" />
      <div aria-hidden className="ar-horizon opacity-45" />

      <div className="relative grid gap-3 px-4 pb-3 pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-5 min-[1100px]:gap-7 min-[1100px]:px-[2.125rem] min-[1100px]:pb-[1.125rem] min-[1100px]:pt-6">
        <div className="flex min-w-0 flex-col gap-1.5 min-[1100px]:gap-2">
          <p className="hidden font-ar-mono text-[0.75rem] font-bold uppercase tracking-[0.18em] text-ar-cyan min-[1100px]:block">
            {t("marquee.kicker")}
          </p>
          {(streak.data?.currentBanner ?? banner.data?.name) && claim.signedIn && (
            <p className="hidden text-[1rem] font-semibold text-ar-ink-dim sm:block min-[1100px]:text-[1.125rem]">
              {streak.data?.currentBanner ?? banner.data?.name}
            </p>
          )}
          <h1 className="font-ar-display text-[1.625rem] leading-[1.15] text-ar-ink [text-shadow:-2px_0_rgb(var(--ar-magenta)),2px_0_rgb(var(--ar-cyan)),0_0_20px_rgb(var(--ar-cyan)/.5)] sm:text-[1.75rem] min-[1100px]:text-[2.75rem] min-[1100px]:[text-shadow:-3px_0_rgb(var(--ar-magenta)),3px_0_rgb(var(--ar-cyan)),0_0_26px_rgb(var(--ar-cyan)/.5)]">
            {claim.signedIn ? t("marquee.day", { day: currentDay }) : t("marquee.dayUnknown")}{" "}
            <small className="text-[0.8125rem] min-[1100px]:text-[1rem] text-ar-violet-2 [text-shadow:none]">
              {t("marquee.of", { total: totalDays })}
            </small>
          </h1>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex min-h-8 items-center gap-2 rounded-lg border border-ar-magenta/55 bg-[rgb(10_5_36/.7)] px-3 text-[0.8125rem] font-semibold text-ar-magenta-2 min-[1100px]:text-[0.84375rem]">
              {claim.signedIn && todayLabel ? (
                <>
                  <span aria-hidden className="inline-flex">
                    {todayLabel.art}
                  </span>
                  {t("marquee.today", { name: todayLabel.label })}
                </>
              ) : (
                t("marquee.signedOutChip")
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:items-end sm:text-right">
          {claim.state === "signedOut" ? (
            <>
              <Button variant="accent" size="lg" href={SIGN_IN_HREF}>
                {t("marquee.signIn")}
              </Button>
              <p className="text-[0.8125rem] text-ar-ink-dim">{t("marquee.signInHint")}</p>
            </>
          ) : claim.state === "claimed" ? (
            <>
              <p className="inline-flex items-center gap-2 font-ar-display text-[0.8125rem] text-ar-lime">
                <Icon.Check s={18} />
                {t("marquee.claimed", { day: currentDay })}
              </p>
              {tomorrowLabel && (
                <p className="text-[0.8125rem] text-ar-ink-dim">{t("marquee.tomorrow", { name: tomorrowLabel })}</p>
              )}
              <Button variant="neutral" size="md" href="/smartrotom/arcade/racha">
                {t("marquee.viewStreak")}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="accent"
                size="lg"
                id={CLAIM_BUTTON_ID}
                onClick={() => void claim.claim()}
                loading={claim.pending}
                disabled={claim.disabled}
              >
                {label}
              </Button>
              {tomorrowLabel && (
                <p className="text-[0.8125rem] text-ar-ink-dim">{t("marquee.tomorrow", { name: tomorrowLabel })}</p>
              )}
            </>
          )}
          {claim.failed && (
            <p role="alert" className="max-w-[20.625rem] text-[0.8125rem] text-ar-danger">
              {t("marquee.claimError")}
            </p>
          )}
        </div>
      </div>

      {rewards.length > 0 && (
        <div className="relative px-4 pb-3 sm:px-5 min-[1100px]:px-[2.125rem] min-[1100px]:pb-[1.125rem]">
          <WeekStrip rewards={rewards} currentDay={currentDay} claimedToday={claim.claimedToday} />
        </div>
      )}
      <div aria-hidden className="ar-bulbs hidden min-[1100px]:block" />

      <ClaimCelebration reward={claim.celebration} onClose={claim.closeCelebration} />
    </section>
  )
}
