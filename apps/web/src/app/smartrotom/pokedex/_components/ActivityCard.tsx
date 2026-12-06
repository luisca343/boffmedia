"use client"

import Link from "next/link"
import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { ArrowRightIcon, Flame } from "@boffmedia/ui"
import { captureStreak, startOfDay, weekActivity, type RegistryRow } from "../_utils/captureLog"
import { CaptureTimeline } from "./CaptureTimeline"

/**
 * The player's activity in one card: the capture streak with this week's bars on top, then the
 * day-grouped capture timeline. Captures (`caughtAt`) and sightings (seen, never caught) are two
 * labelled series; the streak and the weekly total count captures only.
 */
export function ActivityCard({
  registries,
  loading,
  signedOut,
}: {
  registries: RegistryRow[] | undefined
  loading: boolean
  signedOut: boolean
}) {
  const t = useTranslations("pokedex")
  const f = useFormat()

  const { week, streak } = useMemo(() => {
    const rows = registries ?? []
    return { week: weekActivity(rows), streak: captureStreak(rows) }
  }, [registries])

  const max = Math.max(1, ...week.days.map((d) => d.caught + d.seen))
  const today = startOfDay(Date.now())
  const cold = streak.days === 0
  const hint = cold ? t("home.streak.startHint") : !streak.today ? t("home.streak.todayHint") : null

  return (
    <section className="dex-panel flex flex-col gap-4 p-4" aria-labelledby="dex-activity-title">
      <div className="dex-panel-head">
        <h2 id="dex-activity-title" className="m-0 font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
          {t("home.activity.title")}
        </h2>
        {!signedOut && (
          <Link href="/smartrotom/pokedex/mi-pokedex#dex-mine-journal" className="dex-link dex-focus inline-flex items-center gap-1 rounded text-xs">
            {t("recent_view_all")}
            <ArrowRightIcon className="h-3 w-3" />
          </Link>
        )}
      </div>

      {signedOut ? (
        <p className="m-0 rounded-xl bg-white/[0.02] px-4 py-6 text-center text-[0.8125rem] text-pk-surface-400">{t("sidebar.progressSignedOut")}</p>
      ) : (
        <>
          {loading && !registries ? (
            <div className="dex-skel h-[4.5rem]" aria-hidden="true" />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-end justify-between gap-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="dex-flame" data-cold={cold} aria-hidden="true">
                    <Flame className="h-7 w-7" style={{ color: cold ? undefined : "var(--dx-a)" }} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="font-pk-display text-[1.625rem] font-bold leading-none tabular-nums text-pk-surface-50">
                      {streak.days}
                      {streak.truncated && "+"}
                    </span>
                    <span className="text-xs leading-tight text-pk-surface-300">{t("home.streak.streakLabel", { count: streak.days })}</span>
                  </div>
                </div>
                <ol className="m-0 grid w-[9.5rem] shrink-0 list-none grid-cols-7 gap-1 p-0">
                  {week.days.map((d) => {
                    const isToday = d.start === today
                    const future = d.start > today
                    const day = f.date(d.start, { weekday: "long" })
                    return (
                      <li key={d.start} className="flex flex-col items-center gap-1">
                        <div
                          className="flex h-9 w-full flex-col justify-end overflow-hidden rounded bg-white/[0.04]"
                          role="img"
                          aria-label={t("home.streak.barAria", { day, caught: d.caught, seen: d.seen })}
                          style={{ opacity: future ? 0.4 : 1 }}
                        >
                          {d.seen > 0 && <span className="dex-bar-seen block w-full" style={{ height: `${(d.seen / max) * 100}%` }} />}
                          {d.caught > 0 && <span className="dex-bar-caught block w-full" style={{ height: `${(d.caught / max) * 100}%` }} />}
                        </div>
                        <span className={`text-[0.6875rem] ${isToday ? "dex-day-today" : "text-pk-surface-400"}`}>{f.date(d.start, { weekday: "narrow" })}</span>
                      </li>
                    )
                  })}
                </ol>
              </div>
              <p className="m-0 text-xs text-pk-surface-400">
                {week.truncated ? t("home.streak.caughtWeekAtLeast", { count: week.caught }) : t("home.streak.caughtWeek", { count: week.caught })}
                {week.seen > 0 && <> · {t("home.streak.seenWeek", { count: week.seen })}</>}
                {hint && <> · {hint}</>}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-3">
            <h3 className="m-0 font-pk text-[0.8125rem] font-normal text-pk-surface-300">{t("home.timeline.title")}</h3>
            <CaptureTimeline registries={registries} loading={loading} signedOut={false} maxRows={5} />
          </div>
        </>
      )}
    </section>
  )
}
