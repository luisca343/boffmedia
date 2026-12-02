"use client"

import Link from "next/link"
import { useMemo, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { ArrowRightIcon, SparklesIcon } from "@boffmedia/ui"
import { usePokemonStore } from "@/stores/pokemonStore"
import { addDays, captureTimeline, startOfDay, type RegistryRow, type TimelineVariant } from "../_utils/captureLog"
import { speciesLabel } from "../_utils/entryNames"
import { PokemonSprite } from "./PokemonSprite"

const MAX_ROWS = 7

/**
 * Recent captures as a day-grouped timeline. One species caught in several forms
 * the same day is one row with a chip per form — not one row per form.
 */
export function CaptureTimeline({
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
  const pokemonByDex = usePokemonStore((state) => state.pokemonByDex)

  const days = useMemo(() => {
    let budget = MAX_ROWS
    const out = []
    for (const day of captureTimeline(registries ?? [])) {
      if (budget <= 0) break
      const rows = day.rows.slice(0, budget)
      budget -= rows.length
      out.push({ ...day, rows })
    }
    return out
  }, [registries])

  const today = startOfDay(Date.now())
  const dayLabel = (start: number) =>
    start === today
      ? t("home.timeline.today")
      : start === addDays(today, -1)
        ? t("home.timeline.yesterday")
        : f.date(start, { weekday: "long", day: "numeric", month: "short" })

  const variantLabel = (v: TimelineVariant) => {
    if (v.form === "base") return t("hero.baseForm")
    const key = `form_${v.form}`
    return (t.has(key) && t(key).trim()) || v.form
  }

  return (
    <section className="dex-panel flex flex-col gap-3 p-4" aria-labelledby="dex-timeline-title">
      <div className="dex-panel-head">
        <h2 id="dex-timeline-title" className="m-0 font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
          {t("home.timeline.title")}
        </h2>
        <Link href="/smartrotom/pokedex/registro" className="dex-link dex-focus inline-flex items-center gap-1 rounded text-xs">
          {t("recent_view_all")}
          <ArrowRightIcon className="h-3 w-3" />
        </Link>
      </div>

      {signedOut ? (
        <p className="m-0 rounded-xl bg-white/[0.02] px-4 py-6 text-center text-[0.8125rem] text-pk-surface-400">{t("sidebar.progressSignedOut")}</p>
      ) : loading && !registries ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="dex-skel h-11" style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      ) : days.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl bg-white/[0.02] px-4 py-6 text-center">
          <p className="m-0 text-[0.8125rem] font-bold text-pk-surface-100">{t("home.timeline.empty")}</p>
          <p className="m-0 text-[0.75rem] text-pk-surface-400">{t("home.timeline.emptyHint")}</p>
        </div>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {days.map((day, d) => (
            <li key={day.key} className="dex-tl-day">
              <span className="dex-tl-dot" aria-hidden="true" />
              <h3 className="m-0 mb-1 font-pk text-xs font-bold first-letter:uppercase text-pk-surface-300">{dayLabel(day.start)}</h3>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {day.rows.map((row, i) => {
                  const species = pokemonByDex[row.dex]?.name ?? row.name
                  const name = species ? speciesLabel(t, species) : `#${row.dex}`
                  const first = row.variants[0]
                  return (
                    <li key={row.dex} className="dex-rise" style={{ "--i": d * 3 + i } as CSSProperties}>
                      <Link href={`/smartrotom/pokedex/entrada/${row.dex}/${first.form}`} className="dex-tl-row dex-focus">
                        <span className="dex-tl-sprite" data-shiny={row.shiny}>
                          <PokemonSprite id={row.dex} form={first.form} palette={first.palette} width={34} height={34} hide={true} />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[0.8125rem] font-bold text-pk-surface-50">{name}</span>
                            {row.shiny && <SparklesIcon className="h-3 w-3 shrink-0 text-[#f0abfc]" aria-label={t("progress_shiny")} />}
                          </span>
                          {(row.variants.length > 1 || first.form !== "base" || first.palette !== "none") && (
                            <span className="flex flex-wrap gap-1">
                              {row.variants.map((v) => (
                                <span key={`${v.form}:${v.palette}`} className="dex-form-chip" data-shiny={v.palette === "shiny"}>
                                  {variantLabel(v)}
                                  {v.palette === "shiny" && <SparklesIcon className="h-2.5 w-2.5" aria-hidden="true" />}
                                </span>
                              ))}
                            </span>
                          )}
                        </span>
                        <time dateTime={new Date(row.latest).toISOString()} className="shrink-0 font-pk-mono text-xs tabular-nums text-pk-surface-400">
                          {f.time(row.latest, { hour: "2-digit", minute: "2-digit" })}
                        </time>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
