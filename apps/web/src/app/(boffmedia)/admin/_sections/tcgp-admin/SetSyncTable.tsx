"use client"

import { useTranslations } from "next-intl"
import { Checkbox, StatusTag, Table } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { AvCell, AvJobStatusTag, type AvJobStatus } from "../../_components/ui/av-kit"
import { TCGP_SET_TAG } from "../../_components/ui/av-status"
import type { TcgSyncSetStatus } from "@/services/api/boffmedia/ptcgpService"

/** Live state of one set during a run, keyed by set id in the parent. */
export interface SetRunState {
  state: "pending" | "running" | "done" | "skipped" | "error"
  done?: number
  total?: number
  message?: string
  /** Cards upstream publishes no artwork for — a result, not a problem. */
  unavailable?: number
}

const RUN_STATUS: Record<SetRunState["state"], AvJobStatus> = {
  pending: "queued",
  running: "running",
  done: "done",
  skipped: "done",
  error: "error",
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

  return (
    <Table
      dense
      foldBelow="lg"
      columns={[
        {
          key: "set",
          // Lined up with the names, past the checkbox.
          label: <span className="pl-8">{t("colSet")}</span>,
          width: "46%",
          className: "max-w-0",
          fold: "title",
        },
        { key: "cards", label: t("colCards"), align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
        { key: "images", label: t("colImages"), align: "right", className: "whitespace-nowrap tabular-nums", fold: "meta" },
        { key: "state", label: t("colState"), width: "24%", className: "whitespace-nowrap", fold: "status" },
      ]}
      rows={sets.map((set) => {
        const run = runState?.[set.id]
        return {
          id: set.id,
          set: (
            <div className="flex min-w-0 items-center gap-3">
              <Checkbox
                checked={selected.has(set.id)}
                disabled={disabled}
                onChange={() => onToggle(set.id)}
                label={<span className="sr-only">{set.name}</span>}
                className="shrink-0 gap-0 max-lg:-m-3 max-lg:p-3"
              />
              <AvCell title={set.name} sub={<SetNote id={set.id} run={run} />} />
            </div>
          ),
          cards: (
            <span className={cn(set.cardsInDb === 0 && "text-txt-dim")}>
              {t("ofTotal", { have: set.cardsInDb, total: set.cardsRemote || "?" })}
            </span>
          ),
          // Cards with artwork, out of cards stored - not files, because many
          // cards only ever get one locale's asset.
          images: set.cardsInDb === 0 ? (
            <span className="text-txt-dim">0</span>
          ) : (
            t("ofTotal", { have: set.imagesAny, total: set.cardsInDb })
          ),
          state: run ? (
            <AvJobStatusTag status={RUN_STATUS[run.state]} label={<RunLabel run={run} />} />
          ) : (
            <StatusTag {...TCGP_SET_TAG[set.state]}>{t(`state.${set.state}`)}</StatusTag>
          ),
        }
      })}
      rowKey={(r) => String(r.id)}
      isCurrent={(r) => runState?.[String(r.id)]?.state === "running"}
    />
  )
}

/** The set's code, or what its run had to say. */
function SetNote({ id, run }: { id: string; run?: SetRunState }) {
  const t = useTranslations("admin.tcgp")
  if (run?.message) {
    return (
      <span title={run.message} className={cn(run.state === "error" && "text-bad-fg")}>
        {id}, {run.message}
      </span>
    )
  }
  // Nothing to download is a finished result; say so, or the row looks like it
  // silently did nothing.
  if (run?.unavailable) return <>{id}, {t("noArtworkUpstream", { count: run.unavailable })}</>
  return <>{id}</>
}

function RunLabel({ run }: { run: SetRunState }) {
  const t = useTranslations("admin.tcgp")
  if (run.state === "running") {
    return run.total && run.total > 0 ? t("ofTotal", { have: run.done ?? 0, total: run.total }) : t("run.running")
  }
  return t(run.state === "error" ? "run.failed" : `run.${run.state}`)
}
