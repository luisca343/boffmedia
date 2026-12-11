"use client"

import { useMemo, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
// unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, always beside its label)
import { Flame, SparklesIcon } from "@boffmedia/ui"
import type { DexBreakdown } from "../../_hooks/useDexBreakdown"
import { addDays, dayKey, startOfDay, REGISTRY_WINDOW_DAYS, type RegistryRow } from "../../_utils/captureLog"
import { generationLabel, regionName } from "../../_utils/generation"
import { MILESTONE_STEPS } from "../../_utils/milestones"

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
const WEEKS = Math.floor(REGISTRY_WINDOW_DAYS / 7)

/**
 * The blocks of the player's journal, one per Progreso page: the figures (Resumen), the capture calendar
 * (Días de captura) and the milestones (Hitos). The timeline (Diario) and the goals (Objetivos) are their
 * own components; the page chooses which one is shown.
 */

/** The four figures that sum the player up: species, forms, shiny and the capture streak. */
export function ProgressFigures({ breakdown, registries, streakDays }: { breakdown: DexBreakdown | null; registries: RegistryRow[] | undefined; streakDays: number }) {
  const t = useTranslations("pokedex")
  return (
    <ul className="dex-mine-figures m-0 list-none p-0">
      <Figure label={t("index.unitSpecies")} value={breakdown?.species.caught} total={breakdown?.species.total} />
      <Figure label={t("index.unitForms")} value={breakdown?.forms.caught} total={breakdown?.forms.total} />
      {/* unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, labelled) */}
      <Figure label={t("home.collection.statShiny")} value={breakdown?.shiny} icon={<SparklesIcon className="h-5 w-5 text-pk-shiny" aria-hidden="true" />} />
      <Figure
        label={streakDays > 0 ? t("home.streak.streakLabel", { count: streakDays }) : t("progreso.noStreak")}
        value={registries ? streakDays : undefined}
        icon={<Flame className="h-6 w-6" style={{ color: streakDays > 0 ? "var(--dx-a)" : "#75859d" }} aria-hidden="true" />}
      />
    </ul>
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

/** Capture days over the registry window, one column per week, Monday on top. */
export function CaptureCalendar({ registries, loading }: { registries: RegistryRow[] | undefined; loading: boolean }) {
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
export type MilestoneItem = { key: string; label: string; done: boolean; value: number; total: number }

export function useMilestoneItems(breakdown: DexBreakdown | null): MilestoneItem[] {
  const t = useTranslations("pokedex")
  return useMemo(() => {
    if (!breakdown) return []
    const out: MilestoneItem[] = []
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
}

export function MilestonesPanel({ items }: { items: MilestoneItem[] }) {
  const t = useTranslations("pokedex")
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((m) => (
        <li key={m.key} className="flex flex-col gap-1.5" data-done={m.done}>
          <span className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
            <span className={m.done ? "text-pk-tx-1" : "text-pk-tx-2"}>{m.label}</span>
            {m.done ? (
              <span className="text-xs font-semibold text-pk-warning">{t("mine.milestoneDone")}</span>
            ) : (
              <span className="font-pk-mono text-xs tabular-nums text-pk-tx-2">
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
  )
}
