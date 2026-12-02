"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { Flame } from "@boffmedia/ui"
import { captureStreak, startOfDay, weekActivity, type RegistryRow } from "../_utils/captureLog"

/**
 * Capture streak + this week's activity. Captures (`caughtAt`) and sightings
 * (seen, never caught) are two clearly labelled series — the streak and the
 * weekly total count captures only. One card, no inner box.
 */
export function StreakCard({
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
    <section className="dex-panel flex flex-col gap-3 p-4" aria-labelledby="dex-streak-title">
      <div className="dex-panel-head">
        <h2 id="dex-streak-title" className="m-0 font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
          {t("streak_title")}
        </h2>
        {/* Legend keys for the bar chart's two series. */}
        <span className="flex items-center gap-4 text-xs text-pk-surface-400" aria-hidden="true">
          <span className="inline-flex items-center gap-2">
            <span className="dex-bar-caught h-2 w-2 rounded-sm" />
            {t("home.streak.legendCaught")}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="dex-bar-seen h-2 w-2 rounded-sm" />
            {t("home.streak.legendSeen")}
          </span>
        </span>
      </div>

      {signedOut ? (
        <p className="m-0 rounded-xl bg-white/[0.02] px-4 py-6 text-center text-[0.8125rem] text-pk-surface-400">{t("sidebar.progressSignedOut")}</p>
      ) : loading && !registries ? (
        <div className="dex-skel h-[8.5rem]" aria-hidden="true" />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="dex-flame text-[1.75rem]" data-cold={cold} aria-hidden="true">
              <Flame className="h-8 w-8" style={{ color: cold ? undefined : "var(--dx-a)" }} />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="font-pk-display text-[2rem] font-bold leading-none tabular-nums text-pk-surface-50">
                {streak.days}
                {streak.truncated && "+"}
                <span className="ml-2 font-pk text-[0.8125rem] font-normal text-pk-surface-300">
                  {t("home.streak.streakLabel", { count: streak.days })}
                </span>
              </span>
              <span className="mt-1 text-[0.75rem] text-pk-surface-400">
                {week.truncated
                  ? t("home.streak.caughtWeekAtLeast", { count: week.caught })
                  : t("home.streak.caughtWeek", { count: week.caught })}
                {week.seen > 0 && <> · {t("home.streak.seenWeek", { count: week.seen })}</>}
              </span>
            </div>
          </div>

          <ol className="m-0 grid list-none grid-cols-7 gap-2 p-0">
            {week.days.map((d) => {
              const isToday = d.start === today
              const future = d.start > today
              const day = f.date(d.start, { weekday: "long" })
              return (
                <li key={d.start} className="flex flex-col items-center gap-1">
                  <div
                    className="flex h-12 w-full flex-col justify-end overflow-hidden rounded-md bg-white/[0.04]"
                    role="img"
                    aria-label={t("home.streak.barAria", { day, caught: d.caught, seen: d.seen })}
                    style={{ opacity: future ? 0.4 : 1 }}
                  >
                    {d.seen > 0 && <span className="dex-bar-seen block w-full" style={{ height: `${(d.seen / max) * 100}%` }} />}
                    {d.caught > 0 && <span className="dex-bar-caught block w-full" style={{ height: `${(d.caught / max) * 100}%` }} />}
                  </div>
                  <span className={`text-xs ${isToday ? "dex-day-today" : "text-pk-surface-400"}`}>
                    {f.date(d.start, { weekday: "narrow" })}
                  </span>
                </li>
              )
            })}
          </ol>

          {hint && <p className="m-0 text-xs leading-snug text-pk-surface-400">{hint}</p>}
        </div>
      )}
    </section>
  )
}
