"use client"

import { useMemo, useRef, useState, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { Check, X } from "@boffmedia/ui"
import type { DexBreakdown } from "../_hooks/useDexBreakdown"
import { useGoals } from "../_hooks/useGoals"
import { DEFAULT_GOALS, MAX_GOALS, goalPresets, type GoalContext, type GoalPreset, type GoalProgress } from "../_utils/goalPresets"
import type { WeekActivity } from "../_utils/captureLog"
import { TYPE_LABEL_KEYS } from "../_utils/typeColors"
import { generationLabel, regionName, TERAS_GENERATION } from "../_utils/generation"

// Preset id → message key segment. Generation presets (`gen-N`) share one.
// No per-goal icon: a checkbox + text in the picker, and the progress bar colour in the list.
const PRESET_META: Record<string, { key: string }> = {
  "next-gen": { key: "nextGen" },
  "catch-milestone": { key: "catchMilestone" },
  "week-catch": { key: "weekCatch" },
  "streak-7": { key: "streak" },
  "type-master": { key: "typeMaster" },
  "type-specialist": { key: "typeSpecialist" },
  "shiny-hunter": { key: "shinyHunter" },
  explorer: { key: "explorer" },
  legendary: { key: "legendary" },
  "ultra-beasts": { key: "ultraBeasts" },
}
const GEN_META = { key: "gen" }
const metaOf = (id: string) => PRESET_META[id] ?? GEN_META

type Resolved = { preset: GoalPreset; progress: GoalProgress }

/** Up to three goals picked from presets, saved per browser. "Edit" opens the picker dialog. */
export function GoalsCard({
  breakdown,
  week,
  streak,
}: {
  breakdown: DexBreakdown | null
  week: WeekActivity
  streak: number
}) {
  const t = useTranslations("pokedex")
  const [selected, setSelected] = useGoals()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<string[]>(selected)

  const resolved = useMemo(() => {
    const map = new Map<string, Resolved>()
    if (!breakdown) return map
    const ctx: GoalContext = { breakdown, week, streak }
    for (const preset of goalPresets(breakdown)) {
      const progress = preset.compute(ctx)
      if (progress) map.set(preset.id, { preset, progress })
    }
    return map
  }, [breakdown, week, streak])

  const active = selected.map((id) => resolved.get(id)).filter((x): x is Resolved => Boolean(x))

  const open = () => {
    setDraft(selected)
    dialogRef.current?.showModal()
  }
  const close = () => dialogRef.current?.close()
  const save = () => {
    setSelected(draft)
    close()
  }

  const genNameOf = (progress: GoalProgress) => {
    if (progress.gen === undefined) return ""
    const label = generationLabel(t, progress.gen)
    if (progress.gen === TERAS_GENERATION) return label
    const region = regionName(t, progress.gen)
    return region ? `${label} · ${region}` : label
  }
  const titleOf = ({ preset, progress }: Resolved) => {
    const { key } = metaOf(preset.id)
    const genName = genNameOf(progress)
    const typeName = progress.type ? t(TYPE_LABEL_KEYS[progress.type] ?? progress.type) : ""
    return t(`home.goals.preset.${key}.title`, { name: genName, type: typeName, total: progress.total })
  }
  const descOf = ({ preset, progress }: Resolved) =>
    t(`home.goals.preset.${metaOf(preset.id).key}.desc`, { total: progress.total })

  return (
    <section className="dex-panel flex flex-col gap-3 p-4" aria-labelledby="dex-goals-title">
      <div className="dex-panel-head">
        <h2 id="dex-goals-title" className="m-0 font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
          {t("goals_title")}
        </h2>
        <button
          type="button"
          onClick={open}
          disabled={!breakdown}
          aria-haspopup="dialog"
          className="dex-link dex-focus rounded px-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("goals_edit")}
        </button>
      </div>

      {!breakdown ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="dex-skel h-10" style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      ) : active.length === 0 ? (
        <p className="m-0 rounded-xl bg-white/[0.02] p-4 text-center text-[0.8125rem] text-pk-surface-400">{t("home.goals.empty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {active.map((r) => (
            <GoalRow key={r.preset.id} resolved={r} title={titleOf(r)} />
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        className="dex-dialog"
        aria-labelledby="dex-goals-dialog-title"
        aria-describedby="dex-goals-dialog-desc"
        onClick={(e) => {
          // A click on the backdrop lands on the <dialog> itself.
          if (e.target === e.currentTarget) close()
        }}
      >
        <div className="dex-dialog-card">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] p-5 pb-4">
            <div>
              <h2 id="dex-goals-dialog-title" className="m-0 font-pk-display text-[1.125rem] font-bold tracking-tight text-pk-surface-50">
                {t("home.goals.dialogTitle")}
              </h2>
              <p id="dex-goals-dialog-desc" className="m-0 mt-1 text-[0.8125rem] text-pk-surface-400">
                {t("home.goals.dialogDesc", { max: MAX_GOALS })}
              </p>
            </div>
            <button type="button" onClick={close} aria-label={t("home.goals.close")} className="dex-icon-btn dex-focus shrink-0">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
            {(["collection", "generation"] as const).map((group) => {
              const items = [...resolved.values()].filter((r) => r.preset.group === group)
              if (!items.length) return null
              return (
                <div key={group} role="group" aria-labelledby={`dex-goals-group-${group}`} className="flex flex-col gap-2">
                  <h3 id={`dex-goals-group-${group}`} className="m-0 font-pk text-[0.8125rem] font-normal text-pk-surface-300">
                    {group === "collection" ? t("home.goals.groupCollection") : t("home.goals.groupGenerations")}
                  </h3>
                  <div className={group === "collection" ? "grid gap-2 sm:grid-cols-2" : "grid grid-cols-2 gap-2 sm:grid-cols-3"}>
                    {items.map((r) => {
                      const checked = draft.includes(r.preset.id)
                      const full = !checked && draft.length >= MAX_GOALS
                      return (
                        <button
                          key={r.preset.id}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-disabled={full}
                          title={full ? t("home.goals.full", { max: MAX_GOALS }) : undefined}
                          onClick={() => {
                            if (full) return
                            setDraft((prev) => (checked ? prev.filter((id) => id !== r.preset.id) : [...prev, r.preset.id]))
                          }}
                          className="dex-goal-option dex-focus"
                          style={{ "--g": r.progress.color } as CSSProperties}
                        >
                          <span className="dex-goal-check" aria-hidden="true">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-1 leading-tight">
                            <span className="truncate text-[0.8125rem] font-bold text-pk-surface-50">
                              {group === "collection" ? titleOf(r) : genNameOf(r.progress)}
                            </span>
                            <span className="truncate text-xs text-pk-surface-400">
                              {group === "collection" ? descOf(r) : `${r.progress.value}/${r.progress.total}`}
                            </span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] p-4 px-5">
            <span className="text-xs tabular-nums text-pk-surface-400" aria-live="polite">
              {t("home.goals.selectedCount", { count: draft.length, max: MAX_GOALS })}
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDraft([...DEFAULT_GOALS])} className="dex-btn-ghost dex-focus">
                {t("home.goals.reset")}
              </button>
              <button type="button" onClick={close} className="dex-btn-ghost dex-focus">
                {t("home.goals.cancel")}
              </button>
              <button type="button" onClick={save} className="dex-btn-primary dex-focus">
                {t("home.goals.save")}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </section>
  )
}

function GoalRow({ resolved: { progress }, title }: { resolved: Resolved; title: string }) {
  const t = useTranslations("pokedex")
  const done = progress.value >= progress.total
  const pct = progress.total > 0 ? Math.min(100, (progress.value / progress.total) * 100) : 0
  // The goal's colour cue is its progress bar (and the count / "done" text), not an icon tile.
  return (
    <li className="flex min-w-0 flex-col gap-2" style={{ "--g": progress.color } as CSSProperties}>
      <div className="flex items-baseline justify-between gap-2 text-[0.8125rem]">
        <span className="truncate text-pk-surface-100">{title}</span>
        {done ? (
          <span className="shrink-0 text-xs font-bold" style={{ color: "var(--g)" }}>
            {t("home.goals.done")}
          </span>
        ) : (
          <span className="shrink-0 font-pk-mono text-xs tabular-nums text-pk-surface-400">
            <b className="font-bold" style={{ color: "var(--g)" }}>
              {progress.value}
              {progress.atLeast && "+"}
            </b>{" "}
            / {progress.total}
          </span>
        )}
      </div>
      <div
        className="dex-goal-bar"
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={Math.min(progress.value, progress.total)}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
    </li>
  )
}
