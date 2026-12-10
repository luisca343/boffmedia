"use client"

import Link from "next/link"
import { useMemo, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
// unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, always beside its label)
import { Flame, SparklesIcon } from "@boffmedia/ui"
import type { DexBreakdown } from "../../_hooks/useDexBreakdown"
import { addDays, captureStreak, dayKey, startOfDay, REGISTRY_WINDOW_DAYS, type RegistryRow, type WeekActivity } from "../../_utils/captureLog"
import { generationLabel, regionName } from "../../_utils/generation"
import { MILESTONE_STEPS } from "../../_utils/milestones"
import { CaptureTimeline } from "../../_components/CaptureTimeline"
import { GoalsCard } from "../../_components/GoalsCard"

const INDEX = "/smartrotom/pokedex/entrada"
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
const WEEKS = Math.floor(REGISTRY_WINDOW_DAYS / 7)

/**
 * Mi Pokédex as a journal. Top: the four figures that sum the player up. Then progress per
 * region in species and forms, each row a doorway into the index. Then the journal itself: a
 * capture timeline, with the calendar of capture days, goals and milestones beside it.
 */
export function MineJournal({
  breakdown,
  registries,
  loading,
  signedOut,
  week,
}: {
  breakdown: DexBreakdown | null
  registries: RegistryRow[] | undefined
  loading: boolean
  signedOut: boolean
  week: WeekActivity
}) {
  const t = useTranslations("pokedex")
  const streak = useMemo(() => captureStreak(registries ?? []), [registries])

  if (signedOut) {
    return <p className="m-0 rounded-xl bg-white/[0.02] px-4 py-10 text-center text-[0.875rem] text-pk-surface-300">{t("sidebar.progressSignedOut")}</p>
  }

  return (
    <div className="dex-scope flex flex-col gap-10">
      <ul className="dex-mine-figures m-0 list-none p-0">
        <Figure label={t("index.unitSpecies")} value={breakdown?.species.caught} total={breakdown?.species.total} />
        <Figure label={t("index.unitForms")} value={breakdown?.forms.caught} total={breakdown?.forms.total} />
        {/* unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, labelled) */}
        <Figure label={t("home.collection.statShiny")} value={breakdown?.shiny} icon={<SparklesIcon className="h-5 w-5 text-pk-shiny" aria-hidden="true" />} />
        <Figure
          label={t("home.streak.streakLabel", { count: streak.days })}
          value={registries ? streak.days : undefined}
          icon={<Flame className="h-6 w-6" style={{ color: streak.days > 0 ? "var(--dx-a)" : "#75859d" }} aria-hidden="true" />}
        />
      </ul>

      <section aria-labelledby="dex-mine-regions" className="flex flex-col gap-3">
        <h2 id="dex-mine-regions" className="m-0 font-pk-display text-[1.25rem] font-bold tracking-tight text-pk-surface-50">
          {t("mine.regionsTitle")}
        </h2>
        {breakdown ? (
          <ul className="dex-mine-regions m-0 list-none p-0">
            {breakdown.gens.map((g) => (
              <li key={g.gen}>
                <Link href={`${INDEX}?gen=${g.gen}`} className="dex-mine-region dex-focus">
                  <span className="truncate text-[0.875rem] font-semibold text-pk-surface-50">{regionName(t, g.gen) ?? generationLabel(t, g.gen)}</span>
                  <Bar label={t("index.unitSpecies")} caught={g.caught} total={g.total} />
                  <Bar label={t("index.unitForms")} caught={g.forms.caught} total={g.forms.total} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="dex-skel h-40" aria-hidden="true" />
        )}
      </section>

      <div className="grid min-w-0 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-labelledby="dex-mine-journal" className="flex min-w-0 flex-col gap-5">
          <h2 id="dex-mine-journal" className="m-0 font-pk-display text-[1.25rem] font-bold tracking-tight text-pk-surface-50">
            {t("mine.journalTitle")}
          </h2>
          <CaptureTimeline registries={registries} loading={loading} signedOut={signedOut} maxRows={24} />
        </section>
        <aside className="flex min-w-0 flex-col gap-5 xl:pt-12">
          <section className="dex-panel flex flex-col gap-3 p-4" aria-labelledby="dex-mine-calendar">
            <h2 id="dex-mine-calendar" className="m-0 font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
              {t("mine.calendarTitle")}
            </h2>
            <CaptureCalendar registries={registries} loading={loading} />
          </section>
          <GoalsCard breakdown={breakdown} week={week} streak={streak.days} />
          <Milestones breakdown={breakdown} />
        </aside>
      </div>
    </div>
  )
}

function Figure({ label, value, total, icon }: { label: string; value: number | undefined; total?: number; icon?: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 px-5 py-4">
      <span className="flex items-center gap-2">
        {icon}
        <span className="dex-figure text-[2.25rem] leading-none text-pk-surface-50">{value ?? "—"}</span>
        {total !== undefined && <span className="dex-figure self-end pb-0.5 text-[0.9375rem] text-pk-surface-400">/ {total}</span>}
      </span>
      <span className="text-[0.8125rem] text-pk-surface-300">{label}</span>
      {total !== undefined && value !== undefined && (
        <span className="dex-meter" aria-hidden="true">
          <span className="dex-meter-caught" style={{ width: `${pct(value, total)}%` }} />
        </span>
      )}
    </li>
  )
}

function Bar({ label, caught, total }: { label: string; caught: number; total: number }) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2 text-xs text-pk-surface-400">
        {label}
        <span className="font-pk-mono tabular-nums text-pk-surface-200">
          {caught}/{total}
        </span>
      </span>
      <span className="dex-meter" aria-hidden="true">
        <span className="dex-meter-caught" style={{ width: `${pct(caught, total)}%` }} />
      </span>
    </span>
  )
}

/** Capture days over the registry window, one column per week, Monday on top. */
function CaptureCalendar({ registries, loading }: { registries: RegistryRow[] | undefined; loading: boolean }) {
  const t = useTranslations("pokedex")
  const f = useFormat()
  const { cells, max, total } = useMemo(() => {
    const perDay = new Map<string, number>()
    let total = 0
    for (const r of registries ?? []) {
      if (!r.caughtAt) continue
      const k = dayKey(new Date(r.caughtAt))
      perDay.set(k, (perDay.get(k) ?? 0) + 1)
      total++
    }
    const today = startOfDay(Date.now())
    const dow = (new Date(today).getDay() + 6) % 7
    const first = addDays(today, -(WEEKS - 1) * 7 - dow)
    const cells: { start: number; n: number; future: boolean }[] = []
    for (let i = 0; i < WEEKS * 7; i++) {
      const start = addDays(first, i)
      cells.push({ start, n: perDay.get(dayKey(start)) ?? 0, future: start > today })
    }
    return { cells, max: Math.max(1, ...cells.map((c) => c.n)), total }
  }, [registries])

  if (loading && !registries) return <div className="dex-skel h-28" aria-hidden="true" />
  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="dex-calendar" role="img" aria-label={t("mine.calendarAria", { count: total, weeks: WEEKS })} style={{ "--weeks": WEEKS } as CSSProperties}>
        {cells.map((c) => (
          <span
            key={c.start}
            className="dex-calendar-day"
            data-future={c.future || undefined}
            title={`${f.date(c.start, { day: "numeric", month: "short" })} · ${t("mine.calendarDay", { count: c.n })}`}
            style={{ "--v": c.n === 0 ? 0 : 0.3 + (c.n / max) * 0.55 } as CSSProperties}
          />
        ))}
      </div>
      <figcaption className="text-xs text-pk-surface-400">{t("mine.calendarCaption", { count: total, weeks: WEEKS })}</figcaption>
    </figure>
  )
}

/** Milestones reached, and the next one with how far along it is. */
function Milestones({ breakdown }: { breakdown: DexBreakdown | null }) {
  const t = useTranslations("pokedex")
  const items = useMemo(() => {
    if (!breakdown) return []
    const out: { key: string; label: string; done: boolean; value: number; total: number }[] = []
    const steps = MILESTONE_STEPS.filter((n) => n <= breakdown.species.total)
    const reached = steps.filter((n) => breakdown.species.caught >= n)
    const nextStep = steps.find((n) => breakdown.species.caught < n)
    for (const n of reached.slice(-2)) out.push({ key: `s${n}`, label: t("mine.milestoneSpecies", { count: n }), done: true, value: n, total: n })
    if (nextStep) out.push({ key: `s${nextStep}`, label: t("mine.milestoneSpecies", { count: nextStep }), done: false, value: breakdown.species.caught, total: nextStep })
    for (const g of breakdown.gens.filter((x) => x.total > 0 && x.caught >= x.total)) {
      out.push({ key: `g${g.gen}`, label: t("mine.milestoneRegion", { region: regionName(t, g.gen) ?? generationLabel(t, g.gen) }), done: true, value: g.total, total: g.total })
    }
    out.push({ key: "shiny", label: t("mine.milestoneShiny"), done: breakdown.shiny > 0, value: Math.min(breakdown.shiny, 1), total: 1 })
    return out
  }, [breakdown, t])

  return (
    <section className="dex-panel flex flex-col gap-3 p-4" aria-labelledby="dex-mine-milestones">
      <h2 id="dex-mine-milestones" className="m-0 font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
        {t("mine.milestonesTitle")}
      </h2>
      <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
        {items.map((m) => (
          <li key={m.key} className="flex flex-col gap-1.5" data-done={m.done}>
            <span className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
              <span className={m.done ? "text-pk-surface-50" : "text-pk-surface-300"}>{m.label}</span>
              {m.done ? (
                <span className="text-xs font-semibold text-pk-warning">{t("mine.milestoneDone")}</span>
              ) : (
                <span className="font-pk-mono text-xs tabular-nums text-pk-surface-300">
                  {m.value}/{m.total}
                </span>
              )}
            </span>
            {!m.done && (
              <span className="dex-meter" aria-hidden="true">
                <span className="dex-meter-caught" style={{ width: `${pct(m.value, m.total)}%` }} />
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
