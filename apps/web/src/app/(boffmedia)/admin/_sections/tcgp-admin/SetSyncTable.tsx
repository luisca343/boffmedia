"use client"

import { useTranslations } from "next-intl"
import { Badge, CAPTION, DkTable, Icon, type Tone } from "@boffmedia/ui"
import { JOB_STATUS, statusBadge } from "@/components/boffmedia/ui/events/status-map"
import { cn } from "@/lib/utils"
import { AvPill, AvProgressBar } from "../../_components/ui/av-kit"
import type { TcgSyncSetState, TcgSyncSetStatus } from "@/services/api/boffmedia/ptcgpService"

/** Live state of one set during a run, keyed by set id in the parent. */
export interface SetRunState {
  state: "pending" | "running" | "done" | "skipped" | "error"
  done?: number
  total?: number
  message?: string
  /** Cards upstream publishes no artwork for — a result, not a problem. */
  unavailable?: number
}

const STATE_TONE: Record<TcgSyncSetState, Tone> = {
  ok: "ok",
  "images-partial": "warn",
  "cards-partial": "warn",
  missing: "bad",
}

/**
 * The expansion list, doubling as the progress view.
 *
 * Selecting and watching are the same table on purpose: during a run the rows an
 * admin ticked are the rows that fill in, so there is never a question of which
 * expansion the progress bar is talking about.
 */
export function SetSyncTable({
  sets,
  selected,
  onToggle,
  disabled,
  runState,
}: {
  sets: TcgSyncSetStatus[]
  selected: Set<string>
  onToggle: (id: string) => void
  disabled?: boolean
  runState?: Record<string, SetRunState>
}) {
  const t = useTranslations("admin.tcgp")

  if (sets.length === 0) {
    return <p className="py-2 text-13 text-txt-muted">{t("noSets")}</p>
  }

  return (
    <DkTable
      aria-label={t("setsTitle")}
      minWidth="40rem"
      columns={[
        { key: "pick", w: "2rem" },
        { key: "set", label: t("colSet") },
        { key: "cards", label: t("colCards"), w: "10.5rem" },
        { key: "images", label: t("colImages"), w: "10.5rem" },
        { key: "state", label: t("colState"), w: "8.25rem" },
      ]}
    >
      <tbody>
        {sets.map((set) => {
          const run = runState?.[set.id]
          const isChecked = selected.has(set.id)
          // Cards with artwork, out of cards stored - not files, because many
          // cards only ever get one locale's asset.
          const imagesTotal = set.cardsInDb
          const imagesHave = set.imagesAny

          return (
            <tr
              key={set.id}
              className={cn(
                run?.state === "running" && "bg-accent-soft",
                !isChecked && !run && "opacity-disabled",
              )}
            >
              <td>
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={disabled}
                  onChange={() => onToggle(set.id)}
                  aria-label={set.name}
                  className="focus-ring size-4 accent-[var(--accent)] disabled:opacity-disabled"
                />
              </td>

              <td>
                <div className="flex items-center gap-2">
                  <span className={cn(CAPTION, "text-txt-dim")}>
                    {set.id}
                  </span>
                  <span className="truncate text-txt">{set.name}</span>
                </div>
                {run?.message && (
                  <p
                    className={cn(
                      "m-0 mt-0.5 truncate font-mono text-11",
                      run.state === "error" ? "text-bad" : "text-txt-dim",
                    )}
                    title={run.message}
                  >
                    {run.message}
                  </p>
                )}
                {/* Nothing to download is a finished result; say so, or the
                    row looks like it silently did nothing. */}
                {!run?.message && run?.unavailable ? (
                  <p className="m-0 mt-0.5 truncate font-mono text-11 text-txt-dim">
                    {t("noArtworkUpstream", { count: run.unavailable })}
                  </p>
                ) : null}
              </td>

              <td>
                <AvProgressBar
                  value={set.cardsInDb}
                  max={Math.max(set.cardsRemote, set.cardsInDb, 1)}
                  tone={set.cardsRemote > 0 && set.cardsInDb >= set.cardsRemote ? "ok" : "warn"}
                  label={`${set.cardsInDb}/${set.cardsRemote || "?"}`}
                />
              </td>

              <td>
                <AvProgressBar
                  value={imagesHave}
                  max={Math.max(imagesTotal, 1)}
                  tone={set.imagesMissing === 0 && imagesTotal > 0 ? "ok" : "warn"}
                  label={`${imagesHave}/${imagesTotal}`}
                />
              </td>

              <td>
                {run ? <RunPill run={run} /> : <AvPill tone={STATE_TONE[set.state]}>{t(`state.${set.state}`)}</AvPill>}
              </td>
            </tr>
          )
        })}
      </tbody>
    </DkTable>
  )
}

function RunPill({ run }: { run: SetRunState }) {
  const t = useTranslations("admin.tcgp")
  const badge = statusBadge(JOB_STATUS[run.state])

  if (run.state === "running") {
    const label =
      run.total && run.total > 0 ? `${run.done ?? 0}/${run.total}` : t("run.running")
    return (
      <Badge {...badge}>
        <Icon name="refresh" size={11} className="animate-spin motion-reduce:animate-none" />
        {label}
      </Badge>
    )
  }
  if (run.state === "done") return <Badge {...badge}>{t("run.done")}</Badge>
  if (run.state === "skipped") return <Badge {...badge}>{t("run.skipped")}</Badge>
  if (run.state === "error") return <Badge {...badge}>{t("run.failed")}</Badge>
  return <Badge {...badge}>{t("run.pending")}</Badge>
}
