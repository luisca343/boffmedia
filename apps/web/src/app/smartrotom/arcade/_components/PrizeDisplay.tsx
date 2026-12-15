"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useArcadeStreak, useRewardsBanner } from "../_hooks/queries"
import { useStreakClaim, type LandedReward } from "../_hooks/useStreakClaim"
import { useCountdown } from "../_hooks/useCountdown"
import { clockFromLabel } from "../_utils/clock"
import { rewardView } from "../_utils/rewards"
import { weekWindows } from "../_utils/week"
import { Hatch } from "./Hatch"
import { Button, Icon, Skeleton } from "./ui"

/** The id of the one claim button, so the rest of Hoy can point at it. */
export const CLAIM_BUTTON_ID = "arcade-claim"

const SIGN_IN_HREF = "/entrar"

/**
 * Premio del día: the red machine of Hoy. A lit sign with the banner's name, the vitrina of
 * seven windows, and the control deck (LED readouts, the one claim button, the bandeja where
 * the prize lands). One prize per day you enter; skipping a day loses nothing.
 */
export function PrizeDisplay() {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const streak = useArcadeStreak()
  const banner = useRewardsBanner()
  const claim = useStreakClaim()
  const resetIn = useCountdown(claim.signedIn ? streak.data?.nextResetTime : undefined)

  if ((claim.signedIn && streak.isLoading) || banner.isLoading) {
    return (
      <section className="ar-mach ar-vit" role="status">
        <span className="sr-only">{t("hoy.loading")}</span>
        <Skeleton className="h-16 rounded-[10px] [grid-area:mq]" />
        <Skeleton className="h-52 rounded-[14px] [grid-area:case]" />
        <Skeleton className="h-52 rounded-[14px] [grid-area:ctl]" />
      </section>
    )
  }

  const rewards = banner.data?.rewards ?? []
  const totalDays = streak.data?.totalDays ?? 7
  const currentDay = claim.signedIn ? Math.max(1, streak.data?.currentDay ?? 1) : 0
  const bannerName = (claim.signedIn ? streak.data?.currentBanner : undefined) ?? banner.data?.name
  const windows = weekWindows(totalDays, currentDay, claim.claimedToday, claim.signedIn)
  const viewOf = (day: number) => {
    const r = rewards.find((x) => x.day === day)
    return r ? rewardView(r, t, tRoot, 44) : null
  }
  const today = viewOf(currentDay)
  const tomorrow = viewOf((currentDay % totalDays) + 1)

  const line = !claim.signedIn
    ? t("hoy.signedOutLine")
    : today
      ? claim.claimedToday
        ? t("hoy.todayWas", { name: today.label })
        : t("hoy.todayIs", { name: today.label })
      : t("hoy.signedOutLine")

  // After a reload the claim hook has no `landed`: rebuild the tray card from today's banner reward.
  const trayPrize: LandedReward | null =
    claim.landed ??
    (claim.signedIn && claim.claimedToday && today
      ? { kind: today.kind, label: today.label, landing: today.landing, art: today.art }
      : null)

  const clock = clockFromLabel(resetIn)
  const ledAria = claim.signedIn
    ? t("hoy.ledAria", { current: currentDay, total: totalDays, time: resetIn ?? "-" })
    : t("hoy.ledAriaSignedOut")

  const statusKey = (state: "ok" | "hoy" | "pend", next: boolean) =>
    state === "ok" ? "collected" : state === "hoy" ? "today" : next ? "tomorrow" : "day"

  return (
    <section aria-label={t("hoy.title")} className="ar-mach ar-vit">
      <div className="flex items-center gap-3 [grid-area:mq]">
        <i aria-hidden className="ar-bulbs hidden flex-1 arw-1100:block" />
        <div className="ar-mq-s mx-auto">
          <h1 className="ar-mq-t font-ar-display text-[28px] font-normal leading-tight arq-699:text-[22px]">{t("hoy.title")}</h1>
          {bannerName && claim.signedIn && <p className="ar-mq-b font-ar text-[15px] font-bold">{bannerName}</p>}
        </div>
        <i aria-hidden className="ar-bulbs hidden flex-1 arw-1100:block" />
      </div>

      <ol aria-label={t("hoy.caseAria")} className="ar-case [grid-area:case] arq-699:grid-cols-4 arq-699:gap-1.5 arq-699:p-2">
        {windows.map((w) => {
          const view = viewOf(w.day)
          const status = t(`hoy.win.${statusKey(w.state, w.next)}`, { day: w.day })
          return (
            <li
              key={w.day}
              className="ar-vw"
              data-state={w.state}
              data-drop={w.state === "ok" && claim.phase === "dropped" && w.day === currentDay ? "" : undefined}
            >
              <span aria-hidden className="ar-vw-n font-ar-mono text-[13px] font-bold">
                {w.day}
              </span>
              <span className="ar-vw-g">
                <span aria-hidden className="ar-vw-art inline-flex">
                  {view?.art}
                </span>
              </span>
              <b className="ar-vw-name line-clamp-2 font-ar text-[13px] leading-tight arq-699:text-[11px]">{view?.label ?? ""}</b>
              <em aria-hidden className="ar-vw-s font-ar text-[12px] not-italic text-ar-dim">
                {status}
              </em>
              <span className="sr-only">{t("hoy.win.aria", { day: w.day, name: view?.label ?? "", status })}</span>
            </li>
          )
        })}
        <li
          className="col-span-full flex items-center justify-center gap-2 rounded-lg bg-black/70 px-3 py-2 text-ar-dim arq-699:col-span-1 arq-699:flex-col arq-699:gap-1 arq-699:rounded-[9px] arq-699:border-2 arq-699:border-dashed arq-699:border-[#7c838a] arq-699:bg-transparent arq-699:px-1 arq-699:py-1.5 arq-699:text-center arq-699:text-[#2a1512]"
          aria-hidden
        >
          <Icon.Reset s={22} />
          <b className="font-ar text-[14px] leading-tight arq-699:text-[11px]">{t("hoy.loop")}</b>
        </li>
      </ol>

      <div className="ar-ctl ar-vit-ctl [grid-area:ctl]">
        <div className="ar-lcd [grid-area:led]" role="img" aria-label={ledAria}>
          <span aria-hidden>
            <small className="font-ar-mono text-[12px] text-ar-dim">{t("hoy.ledPrize")}</small>
            <b className="ar-led-n font-ar-mono text-[32px]">
              {claim.signedIn ? t("hoy.ledDay", { current: currentDay, total: totalDays }) : `- / ${totalDays}`}
            </b>
          </span>
          <span aria-hidden>
            <small className="font-ar-mono text-[12px] text-ar-dim">{t("hoy.ledChange")}</small>
            <b className="ar-led-n font-ar-mono text-[32px]">{claim.signedIn ? clock : "--:--"}</b>
          </span>
        </div>

        <p className="font-ar text-[15px] font-bold text-[#f8ead0] [grid-area:hoy]">{line}</p>

        <div className="flex flex-col gap-2 [grid-area:act]">
          {claim.state === "signedOut" ? (
            <Button variant="accent" size="lg" full href={SIGN_IN_HREF}>
              {t("claim.signIn")}
            </Button>
          ) : claim.state === "claimed" ? (
            <p className={cn("inline-flex items-center gap-2 font-ar text-[16px] font-bold text-ar-ok")}>
              <Icon.Check s={22} />
              {t("claim.done", { day: currentDay })}
            </p>
          ) : (
            <Button
              variant="accent"
              size="lg"
              full
              id={CLAIM_BUTTON_ID}
              onClick={() => void claim.claim()}
              loading={claim.pending}
              disabled={claim.disabled}
            >
              {claim.state === "pending" ? t("claim.collecting") : claim.state === "offline" ? t("claim.offline") : t("claim.collect")}
            </Button>
          )}
          {claim.failed && (
            <p role="alert" className="font-ar text-[13px] text-ar-bad">
              {t("claim.error")}{" "}
              <button type="button" className="font-bold underline" onClick={() => void claim.claim()}>
                {t("common.retry")}
              </button>
            </p>
          )}
        </div>

        <Hatch landed={trayPrize} settled={!claim.landed} phase={claim.phase} signedIn={claim.signedIn} className="[grid-area:hatch]" />
      </div>

      <p className="font-ar text-[14px] leading-relaxed text-[#f3d5ae] [grid-area:rules]">
        {t("hoy.rules")} {claim.claimedToday && tomorrow ? t("hoy.tomorrow", { name: tomorrow.label }) : ""}
      </p>
    </section>
  )
}
