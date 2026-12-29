"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Banner,
  Button,
  Checkbox,
  Empty,
  Icon,
  LoadingState,
  Menu,
  SearchInput,
  Seg,
  StatusTag,
  toast,
  type IconName,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { AvAction, AvMoreMenu, AvProgressBar, AvStateIcon, type AvJobStatus } from "../../_components/ui/av-kit"
import { AvFrame, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame"
import {
  PtcgpService,
  type TcgSyncEvent,
  type TcgSyncFailure,
  type TcgSyncStage,
  type TcgSyncStatus,
} from "@/services/api/boffmedia/ptcgpService"
import { SetSyncTable, type SetRunState } from "./SetSyncTable"
import {
  EMPTY_SELECTION,
  buildSyncPlan,
  incompleteSetIds,
  type TcgSyncSelection,
} from "./syncPlan"

const SERIES_ID = "tcgp"

interface JobState {
  status: AvJobStatus
  stages: TcgSyncStage[]
  stageStates: Partial<Record<TcgSyncStage, "pending" | "running" | "done" | "error">>
  setStates: Record<string, SetRunState>
  setsInRun: number
  stagesWithSets: number
  counts: { downloaded: number; updated: number; skipped: number; failed: number }
  failures: TcgSyncFailure[]
  durationMs: number
  /** The set being walked, and how far into the stage it is. */
  current: { setId: string; setName: string; index: number; total: number; finished: boolean } | null
}

const IDLE_JOB: JobState = {
  status: "idle",
  stages: [],
  stageStates: {},
  setStates: {},
  setsInRun: 0,
  stagesWithSets: 0,
  counts: { downloaded: 0, updated: 0, skipped: 0, failed: 0 },
  failures: [],
  durationMs: 0,
  current: null,
}

/**
 * Selective catalogue sync for TCG Pocket.
 *
 * Replaces the single "download everything" button: each data type is picked
 * independently, expansions are picked one by one, the run streams its progress,
 * and a set that fails is reported without taking the rest of the run with it.
 */
export function TcgpSync() {
  const t = useTranslations("admin.tcgp")
  const locale = useLocale()

  const [status, setStatus] = useState<TcgSyncStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [selection, setSelection] = useState<TcgSyncSelection>({
    ...EMPTY_SELECTION,
    sets: true,
    cards: true,
  })
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [job, setJob] = useState<JobState>(IDLE_JOB)
  const [search, setSearch] = useState("")
  const [show, setShow] = useState<"all" | "incomplete">("all")
  const [optionsOpen, setOptionsOpen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const running = job.status === "running"

  // ── status ────────────────────────────────────────────────────────────────

  const loadStatus = useCallback(
    async (keepSelection = true) => {
      setLoading(true)
      setStatusError(null)
      try {
        const res = await PtcgpService.getSyncStatus(SERIES_ID)
        const data = res.data
        if (!data) throw new Error(t("statusFailed"))
        setStatus(data)
        if (!keepSelection) return
        setSelectedIds((prev) => {
          // First load (or a wiped catalogue): pre-select what is not complete,
          // which is the common case — nobody re-imports finished expansions.
          if (prev.size === 0) {
            const incomplete = incompleteSetIds(data)
            return new Set(incomplete.length > 0 ? incomplete : data.sets.map((s) => s.id))
          }
          const alive = new Set(data.sets.map((s) => s.id))
          return new Set([...prev].filter((id) => alive.has(id)))
        })
      } catch (error) {
        setStatusError(error instanceof Error ? error.message : t("statusFailed"))
      } finally {
        setLoading(false)
      }
    },
    [t],
  )

  useEffect(() => {
    void loadStatus(true)
  }, [loadStatus])

  // Abort an in-flight run if the section unmounts, so the API stops too.
  useEffect(() => () => abortRef.current?.abort(), [])

  // ── selection ─────────────────────────────────────────────────────────────

  const sets = status?.sets ?? []
  const plan = useMemo(() => buildSyncPlan(status, selection, selectedIds), [status, selection, selectedIds])

  const toggleSet = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectAll = () => setSelectedIds(new Set(sets.map((s) => s.id)))
  const selectNone = () => setSelectedIds(new Set())
  const selectIncomplete = () => setSelectedIds(new Set(incompleteSetIds(status)))

  const applyPreset = (preset: "full" | "update") => {
    if (preset === "full") {
      setSelection({ series: true, sets: true, cards: true, images: true, force: false })
      selectAll()
    } else {
      setSelection({ series: false, sets: true, cards: true, images: false, force: false })
      selectIncomplete()
    }
  }

  const setToggle = (key: keyof TcgSyncSelection) => (value: boolean) =>
    setSelection((prev) => ({ ...prev, [key]: value }))

  // ── run ───────────────────────────────────────────────────────────────────

  const start = async (overrideSetIds?: string[]) => {
    const setIds = overrideSetIds ?? [...selectedIds]
    const controller = new AbortController()
    abortRef.current = controller

    setJob({ ...IDLE_JOB, status: "running" })

    try {
      await PtcgpService.streamSync(
        {
          seriesId: SERIES_ID,
          series: selection.series,
          sets: selection.sets,
          cards: selection.cards,
          images: selection.images,
          force: selection.force,
          setIds,
        },
        (event) => setJob((prev) => reduceEvent(prev, event)),
        controller.signal,
      )
    } catch (error) {
      if (controller.signal.aborted) {
        setJob((prev) => ({ ...prev, status: "cancelled", current: null }))
      } else {
        const message = error instanceof Error ? error.message : t("error")
        setJob((prev) => ({
          ...prev,
          status: "error",
          current: null,
          failures: [...prev.failures, { stage: "series", scope: SERIES_ID, message }],
        }))
        toast({ msg: message, tone: "bad" })
      }
    } finally {
      abortRef.current = null
      // Counts changed under us — refresh so the table reflects what landed,
      // including after a cancel or a partial failure.
      void loadStatus(true)
    }
  }

  const cancel = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setJob((prev) => ({ ...prev, status: "cancelled", current: null }))
  }

  const retryFailed = () => {
    const failedSets = job.failures.filter((f) => f.stage === "cards" || f.stage === "images").map((f) => f.scope)
    const unique = [...new Set(failedSets)]
    if (unique.length === 0) return
    setSelectedIds(new Set(unique))
    void start(unique)
  }

  // ── derived ───────────────────────────────────────────────────────────────

  const outdated = sets.filter((s) => s.state !== "ok").length
  const failedSetCount = new Set(
    job.failures.filter((f) => f.stage === "cards" || f.stage === "images").map((f) => f.scope),
  ).size

  const term = search.trim().toLowerCase()
  const shown = sets.filter(
    (s) =>
      (!term || s.name.toLowerCase().includes(term) || s.id.toLowerCase().includes(term)) &&
      // A set that completes during a run stays put until its result is cleared.
      (show === "all" || s.state !== "ok" || Boolean(job.setStates[s.id])),
  )

  const touchesSets = selection.cards || selection.images
  const planParts = [
    plan.cardsToFetch > 0 && t("planCards", { count: plan.cardsToFetch }),
    plan.imagesToDownload > 0 && t("planImages", { count: plan.imagesToDownload }),
    // Two short lists beside cards by the hundred: only worth a word alone.
    !touchesSets && selection.sets && t("planSets"),
    !touchesSets && selection.series && t("planSeries"),
  ].filter((part): part is string => Boolean(part))
  const planText = planParts.length === 0
    ? t(plan.empty ? "planEmpty" : "planLists")
    : t("planLine", { what: new Intl.ListFormat(locale, { type: "conjunction" }).format(planParts) })

  return (
    <AvFrame
      title={t("title")}
      meta={
        status && (
          <>
            <span>
              {status.setsRemote > status.setsInDb
                ? t("metaSetsOf", { have: status.setsInDb, total: status.setsRemote })
                : t("metaSets", { count: status.setsInDb })}
            </span>
            <span>
              {status.cardsRemote > status.cardsInDb
                ? t("metaCardsOf", { have: status.cardsInDb, total: status.cardsRemote })
                : t("metaCards", { count: status.cardsInDb })}
            </span>
            <span>{t("readingImages", { have: status.imagesPresent, total: status.imagesExpected })}</span>
            {outdated > 0 && (
              <StatusTag tone="warn" icon="alert">
                {t("kpiOutdated", { count: outdated })}
              </StatusTag>
            )}
          </>
        )
      }
      actions={
        <>
          <Button icon="refresh" disabled={running || !status} onClick={() => applyPreset("full")}>
            {t("presetFull")}
          </Button>
          <AvMoreMenu
            items={[
              { label: t("presetUpdate"), icon: "check", disabled: running || !status, onSelect: () => applyPreset("update") },
              { label: t("refreshStatus"), icon: "refresh", disabled: running || loading, onSelect: () => void loadStatus(true) },
            ]}
          />
        </>
      }
      side={
        <AvSidePanel open={optionsOpen} onClose={() => setOptionsOpen(false)} title={t("whatTitle")} description={t("desc")}>
          <div className="pb-5">
            <DataTypeRow
              label={t("typeSeries")}
              hint={t("typeSeriesHint")}
              checked={selection.series}
              onChange={setToggle("series")}
              disabled={running}
            />
            <DataTypeRow
              label={t("typeSets")}
              hint={t("typeSetsHint")}
              checked={selection.sets}
              onChange={setToggle("sets")}
              disabled={running}
            />
            <DataTypeRow
              label={t("typeCards")}
              hint={t("typeCardsHint")}
              checked={selection.cards}
              onChange={setToggle("cards")}
              disabled={running}
            />
            <DataTypeRow
              label={t("typeImages")}
              hint={t("typeImagesHint")}
              checked={selection.images}
              onChange={setToggle("images")}
              disabled={running}
            />
            <DataTypeRow
              label={t("typeForce")}
              hint={t("typeForceHint")}
              checked={selection.force}
              onChange={setToggle("force")}
              disabled={running}
            />
          </div>
        </AvSidePanel>
      }
      footer={
        status && (
          <>
            <b className="font-body text-14 font-semibold text-txt">{t("selectedCount", { count: selectedIds.size })}</b>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <Checkbox label={t("typeCards")} checked={selection.cards} onChange={setToggle("cards")} disabled={running} />
              <span className="inline-flex items-center gap-2">
                <Checkbox label={t("typeImages")} checked={selection.images} onChange={setToggle("images")} disabled={running} />
                {selection.images && <AvStateIcon icon="alert" tone="warn" label={t("typeImagesWarn")} />}
              </span>
              {/* On a phone the bar would take half the screen; the panel has it too. */}
              <Checkbox
                label={t("typeForce")}
                checked={selection.force}
                onChange={setToggle("force")}
                disabled={running}
                className="max-md:hidden"
              />
              <AvAction
                name="sliders"
                aria-label={t("moreOptions")}
                aria-expanded={optionsOpen}
                onClick={() => setOptionsOpen((open) => !open)}
              />
            </span>
            <span className="flex min-w-0 flex-1 basis-[27rem] items-center gap-x-4 gap-y-2.5 max-md:basis-full max-md:flex-col max-md:items-stretch">
              <span className="min-w-0 flex-1 font-body text-14 leading-snug text-txt-muted md:text-right">
                {planText}
                {plan.setsSkipped.length > 0 && `. ${t("planSkipped", { count: plan.setsSkipped.length })}`}
              </span>
              <Button
                variant="pri"
                icon="download"
                className="shrink-0"
                onClick={() => start()}
                disabled={loading || running || plan.empty}
              >
                {t(selection.force ? "startForce" : "startSync")}
              </Button>
            </span>
          </>
        )
      }
    >
      {statusError && (
        <Banner
          tone="bad"
          title={t("statusFailed")}
          className="mb-4"
          actions={
            <Button size="sm" icon="refresh" loading={loading} onClick={() => loadStatus(true)}>
              {t("refreshStatus")}
            </Button>
          }
        >
          {statusError}
        </Banner>
      )}

      {status && !status.remoteAvailable && (
        <Banner tone="warn" title={t("remoteDown")} className="mb-4">
          {t("remoteDownHint")}
          {status.remoteError ? ` ${status.remoteError}` : ""}
        </Banner>
      )}

      {job.status !== "idle" && (
        <RunPane
          job={job}
          failedSetCount={failedSetCount}
          onCancel={cancel}
          onRetry={retryFailed}
          onReset={() => setJob(IDLE_JOB)}
        />
      )}

      {!status ? (
        loading && <LoadingState size="panel" title={t("loading")} />
      ) : sets.length === 0 ? (
        <Empty size="panel" icon="cards" title={t("noSetsTitle")} description={t("noSets")} />
      ) : (
        <>
          <AvToolbar>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={t("searchPlaceholder")}
              className="min-w-[12.5rem] max-w-[23.75rem] flex-1"
            />
            <Seg
              size="md"
              voice="quiet"
              aria-label={t("showLabel")}
              value={show}
              onChange={(value) => setShow(value as typeof show)}
              options={[
                { value: "all", label: t("showAll") },
                { value: "incomplete", label: t("showIncomplete") },
              ]}
            />
            <Menu
              trigger={
                <Button voice="quiet" variant="ghost" iconRight="chevronDown" disabled={running}>
                  {t("selectLabel")}
                </Button>
              }
              items={[
                { label: t("selectAll"), onSelect: selectAll },
                { label: t("selectIncomplete"), onSelect: selectIncomplete },
                { label: t("selectNone"), onSelect: selectNone },
              ]}
            />
          </AvToolbar>
          {!touchesSets && <p className="mb-3 font-body text-14 text-txt-muted">{t("setsIgnored")}</p>}
          {shown.length === 0 ? (
            <Empty size="panel" icon="search" title={t("noMatchTitle")}>
              <Button
                variant="ghost"
                onClick={() => {
                  setSearch("")
                  setShow("all")
                }}
              >
                {t("clearFilters")}
              </Button>
            </Empty>
          ) : (
            <SetSyncTable
              sets={shown}
              selected={selectedIds}
              onToggle={toggleSet}
              disabled={running}
              runState={job.status === "idle" ? undefined : job.setStates}
            />
          )}
        </>
      )}
    </AvFrame>
  )
}

/* ---- the run in progress, then its result ----------------------------------- */

const STAGE_ICON: Record<TcgSyncStage, IconName> = {
  series: "list",
  sets: "layers",
  cards: "cards",
  images: "image",
}

function RunPane({
  job,
  failedSetCount,
  onCancel,
  onRetry,
  onReset,
}: {
  job: JobState
  failedSetCount: number
  onCancel: () => void
  onRetry: () => void
  onReset: () => void
}) {
  const t = useTranslations("admin.tcgp")
  const running = job.status === "running"
  const { current } = job
  const stage = job.stages.find((s) => job.stageStates[s] === "running")
  const item = current && !current.finished ? job.setStates[current.setId] : undefined
  const itemTotal = item?.total ?? 0
  const itemDone = item?.done ?? 0

  // Every set is walked once per stage that touches sets, so finished stages
  // count whole and the running one counts up to the set it is on.
  const doneStages = job.stages.filter(
    (s) => (s === "cards" || s === "images") && (job.stageStates[s] === "done" || job.stageStates[s] === "error"),
  ).length
  const inStage = current
    ? current.finished
      ? current.index
      : current.index - 1 + (itemTotal > 0 ? itemDone / itemTotal : 0)
    : 0
  const totalSteps = job.setsInRun * job.stagesWithSets

  const counts = [
    t("countDownloaded", { count: job.counts.downloaded }),
    t("countUpdated", { count: job.counts.updated }),
    t("countSkipped", { count: job.counts.skipped }),
  ]

  return (
    <section aria-label={t("runTitle")} className="mb-5 border border-solid border-line bg-panel px-[1.125rem] py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Icon
          name={RUN_ICON[job.status].icon}
          size={19}
          aria-hidden
          className={cn("shrink-0", RUN_ICON[job.status].className)}
        />
        <p className="m-0 min-w-0 flex-1 font-body text-14 leading-snug text-txt-muted">
          <b className="font-semibold text-txt">
            {running && stage ? t(`running.${stage}`) : running ? t("running.start") : t(`finished.${job.status}`)}
          </b>{" "}
          {running
            ? current && t("runningSet", { name: current.setName, index: current.index, total: current.total })
            : job.durationMs > 0 && t("tookSeconds", { count: Math.round(job.durationMs / 1000) })}
        </p>
        {running ? (
          <Button size="sm" onClick={onCancel}>
            {t("cancel")}
          </Button>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            {failedSetCount > 0 && (
              <Button size="sm" icon="refresh" onClick={onRetry}>
                {t("retryFailed", { count: failedSetCount })}
              </Button>
            )}
            <AvAction name="x" aria-label={t("reset")} onClick={onReset} />
          </span>
        )}
      </div>

      {running && totalSteps > 0 && (
        <AvProgressBar value={doneStages * job.setsInRun + (stage ? inStage : 0)} max={totalSteps} className="mt-3" />
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        {job.stages.map((s) => {
          const state = job.stageStates[s]
          return (
            <StatusTag
              key={s}
              icon={state === "done" ? "check" : state === "error" ? "alert" : STAGE_ICON[s]}
              tone={state === "done" ? "ok" : state === "running" && running ? "accent" : state === "error" ? "bad" : "neutral"}
            >
              {s === stage && running && itemTotal > 0
                ? t("stageProgress", { stage: t(`stage.${s}`), have: itemDone, total: itemTotal })
                : t(`stage.${s}`)}
            </StatusTag>
          )
        })}
        <span className="ml-auto font-body text-13 leading-snug text-txt-muted max-md:ml-0 max-md:w-full">
          {counts.join(", ")},{" "}
          <span className={cn(job.counts.failed > 0 && "font-medium text-bad-fg")}>
            {t("countFailed", { count: job.counts.failed })}
          </span>
        </span>
      </div>

      {job.failures.length > 0 && (
        <div className="mt-4">
          <h3 className="m-0 mb-1.5 font-body text-14 font-semibold normal-case not-italic leading-snug text-txt">
            {t("failuresTitle", { count: job.failures.length })}
          </h3>
          <ul className="bm-scroll m-0 max-h-40 list-none overflow-y-auto p-0">
            {job.failures.map((f, i) => (
              <li
                key={`${f.scope}-${i}`}
                className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-solid border-line py-2 font-body text-13 leading-snug"
              >
                <span className="text-txt">
                  {t(`stage.${f.stage}`)}, {f.scope}
                </span>
                <span className="min-w-0 flex-1 basis-60 text-txt-muted">{f.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

const RUN_ICON: Record<AvJobStatus, { icon: IconName; className: string }> = {
  idle: { icon: "clock", className: "text-txt-muted" },
  queued: { icon: "clock", className: "text-txt-muted" },
  running: { icon: "refresh", className: "animate-spin text-accent motion-reduce:animate-none" },
  done: { icon: "check", className: "text-ok" },
  error: { icon: "alert", className: "text-bad" },
  cancelled: { icon: "stop", className: "text-txt-muted" },
}

/* ---- one selectable data type ---------------------------------------------- */

function DataTypeRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="border-b border-solid border-line py-3 first:pt-0 last:border-b-0">
      <Checkbox label={label} checked={checked} onChange={onChange} disabled={disabled} />
      <p className="m-0 mt-1 pl-[1.9375rem] font-body text-13 leading-normal text-txt-muted">{hint}</p>
    </div>
  )
}

/* ---- event → state --------------------------------------------------------- */

/**
 * Folds one SSE frame into the job state. Kept pure so the stream handler is a
 * one-liner and the whole run is replayable from its events.
 */
function reduceEvent(prev: JobState, event: TcgSyncEvent): JobState {
  switch (event.type) {
    case "start": {
      const stagesWithSets = event.stages.filter((s) => s === "cards" || s === "images").length
      const setStates: Record<string, SetRunState> = {}
      for (const s of event.sets) setStates[s.id] = { state: "pending" }
      return {
        ...prev,
        stages: event.stages,
        stageStates: Object.fromEntries(event.stages.map((s) => [s, "pending" as const])),
        setStates,
        setsInRun: event.sets.length,
        stagesWithSets,
      }
    }

    case "stage":
      return {
        ...prev,
        stageStates: { ...prev.stageStates, [event.stage]: event.state === "error" ? "error" : event.state },
        counts: event.counts
          ? {
              // Stage totals already include their per-set counts; only the
              // set-less stages (series, sets) add anything here.
              ...prev.counts,
              ...(event.stage === "series" || event.stage === "sets"
                ? {
                    downloaded: prev.counts.downloaded + event.counts.downloaded,
                    updated: prev.counts.updated + event.counts.updated,
                    skipped: prev.counts.skipped + event.counts.skipped,
                    failed: prev.counts.failed + event.counts.failed,
                  }
                : {}),
            }
          : prev.counts,
        current: event.state === "running" ? null : prev.current,
      }

    case "set": {
      const next: SetRunState =
        event.state === "running"
          ? { state: "running", done: 0, total: 0 }
          : {
              state: event.state === "done" ? "done" : event.state === "skipped" ? "skipped" : "error",
              message: event.message,
              unavailable: event.unavailable,
            }
      return {
        ...prev,
        setStates: { ...prev.setStates, [event.setId]: next },
        counts: event.counts
          ? {
              downloaded: prev.counts.downloaded + event.counts.downloaded,
              updated: prev.counts.updated + event.counts.updated,
              skipped: prev.counts.skipped + event.counts.skipped,
              failed: prev.counts.failed + event.counts.failed,
            }
          : prev.counts,
        current: {
          setId: event.setId,
          setName: event.setName,
          index: event.index,
          total: event.total,
          finished: event.state !== "running",
        },
      }
    }

    case "item": {
      const current = prev.setStates[event.setId]
      if (!current || current.state !== "running") return prev
      return {
        ...prev,
        setStates: {
          ...prev.setStates,
          [event.setId]: { ...current, done: event.done, total: event.total },
        },
      }
    }

    case "done":
      return {
        ...prev,
        status: event.cancelled ? "cancelled" : event.counts.failed > 0 ? "error" : "done",
        durationMs: event.durationMs,
        // The server's totals are authoritative; the running tally was only there
        // to give the numbers something to move against during the run.
        counts: event.counts,
        failures: event.failures,
        current: null,
      }

    default:
      return prev
  }
}
