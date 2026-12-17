"use client"

import { useMemo, useState, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Empty, LoadError, Skeleton, Button } from "../boletin"
import { useViariaRoads } from "../../_hooks/useViariaRoads"
import { useViariaRecords, type ViariaRecordsState, type WriteResult } from "../../_hooks/useViariaRecords"
import { useViariaSession } from "../../_hooks/useViariaSession"
import { buildViariaView, issueActionFor, knownViariaError, workActionFor, type ViariaRecords, type ViariaView } from "../../_utils/viaria/apiMapper"
import { pendingClosures, syncCutClosure, syncWorkClosure, type ClosureOutcome, type ClosurePort, type PendingClosure } from "../../_utils/viaria/closure"
import type { RoadMap } from "../../_utils/viaria/roadAdapter"
import type { Road } from "../../_types/viaria"
import type { ViariaTab } from "../../_utils/viaria/tabs"
import type { RoadDraft } from "../../_utils/viaria/roads"
import type { IssueDraft } from "../../_utils/viaria/issues"
import { openIssueForAsset } from "../../_utils/viaria/issues"
import type { WorkDraft } from "../../_utils/viaria/works"
import { CarreterasView, initialCarreterasState, type CarreterasState } from "./viaria/carreteras/CarreterasView"
import { InventarioView, startInventario, type InventarioState } from "./viaria/inventario/InventarioView"
import { IncidentsView, initialIncidentsState, type IncidentsViewState } from "./viaria/incidencias/IncidentsView"
import { WorksView, initialWorksState, type WorkTarget, type WorksViewState } from "./viaria/obras/WorksView"
import { HistoryView, initialHistoryState, type HistoryViewState } from "./viaria/historial/HistoryView"
import { initialPlanoState, type PlanoState } from "./viaria/plano/PlanoView"
import { initialGpsState, type GpsViewState } from "./viaria/gps/GpsView"
import type { AssetState, Network } from "../../_types/viaria"

export type RecordsTab = Extract<ViariaTab, "carreteras" | "inventario" | "incidencias" | "obras" | "historial">

/** The ledger opens without the game: it reads only the API. The other tabs need the live links for their segments. */
const EMPTY_MAP: RoadMap = {
  net: { version: 0, roads: [], nodes: [], segments: [], causes: [], roundabouts: [], assets: [], signs: [], issues: [], works: [], audit: [] } as Network,
  keys: new Map(),
  causes: false,
  revision: 0,
}

/** Refusal codes the restriction messages know; anything else reads as the generic one. */
const REFUSAL_CODES = [
  "revision",
  "key",
  "reason",
  "reasonTooLong",
  "reasonForbidden",
  "direction",
  "accessDirection",
  "causeId",
  "unsupported",
  "noKey",
  "noOwnCause",
  "severalCauses",
  "stale_revision",
  "bad_request",
  "unknown_key",
  "cause_not_found",
  "unknown",
  "busy",
] as const
const refusalKey = (code: string) => ((REFUSAL_CODES as readonly string[]).includes(code) ? code : "unknown")

/** The Gobierno records of the red viaria, read and written through the API. The game supplies the links only. */
export function LiveRecords({ tab }: { tab: RecordsTab }) {
  const t = useTranslations("boletin.viaria")
  const roads = useViariaRoads()
  const records = useViariaRecords({ registers: tab !== "historial", ledger: tab === "historial" })
  if (records.status === "error" || (tab !== "historial" && roads.status === "error")) {
    return <LoadError onRetry={() => { roads.retry(); records.retry() }} />
  }
  if (records.status === "loading" || (tab !== "historial" && roads.status === "loading")) return <Skeleton />
  if (!records.records) return null
  if (tab !== "historial" && (roads.status === "offline" || !roads.map)) return <Empty title={t("offline.title")} body={t("offline.body")} />
  return <Registers tab={tab} map={roads.map ?? EMPTY_MAP} data={records.records} records={records} roads={roads} />
}

function Registers({
  tab,
  map,
  data,
  records,
  roads,
}: {
  tab: RecordsTab
  map: RoadMap
  data: ViariaRecords
  records: ViariaRecordsState
  roads: ReturnType<typeof useViariaRoads>
}) {
  const t = useTranslations("boletin.viaria")
  const tk = useTranslations("boletin.viaria.inventario")
  const router = useRouter()
  const pathname = usePathname()
  const go = (next: ViariaTab) => router.push(`${pathname}?tab=${next}`, { scroll: false })

  const view: ViariaView = useMemo(() => buildViariaView(map, data), [map, data])
  const net = view.net

  const [carreteras, setCarreteras] = useViariaSession<CarreterasState>("carreteras", initialCarreterasState)
  const [inventario, setInventario] = useViariaSession<InventarioState>("inventario", startInventario(net))
  const [incidents, setIncidents] = useViariaSession<IncidentsViewState>("incidencias", initialIncidentsState)
  const [works, setWorks] = useViariaSession<WorksViewState>("obras", initialWorksState)
  const [history, setHistory] = useViariaSession<HistoryViewState>("historial", initialHistoryState)
  const [, setPlano] = useViariaSession<PlanoState>("plano", initialPlanoState)
  const [, setGps] = useViariaSession<GpsViewState>("gps", initialGpsState)
  const [notice, setNotice] = useState<string | null>(null)

  /** The port the closure sync uses: a fresh Roads read and the revision-checked ops of the live network. */
  const port: ClosurePort = {
    read: roads.readFresh,
    apply: async (edit) => {
      const out = await roads.apply(edit)
      return out.ok ? { ok: true } : { ok: false, code: out.code }
    },
  }

  const apiMessage = (result: WriteResult<unknown>): string | null => {
    if (result.ok) return null
    const known = knownViariaError(result.code)
    if (known) return t(`api.errors.${known}`)
    return result.code === "busy" ? t("api.errors.busy") : t("api.errors.generic")
  }
  const closureMessage = (out: ClosureOutcome): string | null => {
    if (out.status === "applied") return null
    if (out.status === "pending") return t("closure.pending")
    return t("closure.refused", { reason: t(`restrictionErrors.${refusalKey(out.code)}`) })
  }

  const openPlan = (segmentId: string) => {
    setPlano((current) => ({ ...current, segmentId, nodeId: null }))
    go("red")
  }
  const openGps = (segmentId: string) => {
    const seg = net.segments.find((s) => s.id === segmentId)
    if (!seg) return
    setGps((current) => ({ ...current, from: seg.from, to: seg.to, step: 0 }))
    go("gps")
  }

  // ── Pending closures: what the registers ask for and the network does not show yet ─────────────────────
  const pending = useMemo(() => pendingClosures(map, net.works, net.issues), [map, net.works, net.issues])
  const retryOne = async (p: PendingClosure): Promise<ClosureOutcome> => {
    if (p.kind === "work") {
      const w = net.works.find((x) => x.id === p.id)
      const key = w ? map.keys.get(w.segmentId) : undefined
      if (!w || !key) return { status: "refused", code: "unknown_key" }
      return syncWorkClosure(port, { workId: w.id, key, closes: true, direction: w.closureDirection ?? "both", reason: w.reason, want: p.want })
    }
    const i = net.issues.find((x) => x.id === p.id)
    const key = i ? map.keys.get(i.segmentId) : undefined
    if (!i || !key) return { status: "refused", code: "unknown_key" }
    return syncCutClosure(port, { issueId: i.id, key, confirmed: true, reason: i.detail || i.title })
  }
  const retryAll = async () => {
    let last: string | null = null
    for (const p of pending) last = closureMessage(await retryOne(p)) ?? last
    setNotice(last)
  }
  const pendingLabel = (p: PendingClosure): string => {
    if (p.kind === "work") {
      const w = net.works.find((x) => x.id === p.id)
      return t("closure.pendingWork", { title: w?.title ?? p.id, action: p.want === "present" ? t("closure.wantAdd") : t("closure.wantRemove") })
    }
    const i = net.issues.find((x) => x.id === p.id)
    return t("closure.pendingCut", { title: i?.title ?? p.id })
  }

  const banner =
    tab === "incidencias" || tab === "obras" ? (
      <div className="flex flex-col gap-2 px-5 pt-3">
        {view.unplaced > 0 ? <p className="mut" style={{ margin: 0, fontSize: 13 }}>{t("api.unplaced", { count: view.unplaced })}</p> : null}
        {pending.length > 0 ? (
          <div className="flex flex-col gap-2" role="status" aria-label={t("closure.pendingTitle")}>
            <p className="kick" style={{ margin: 0 }}>{t("closure.pendingTitle")}</p>
            {pending.map((p) => (
              <p key={`${p.kind}-${p.id}-${p.want}`} className="text-sm" style={{ margin: 0 }}>{pendingLabel(p)}</p>
            ))}
            <div>
              <Button size="sm" disabled={records.busy} onClick={() => void retryAll()}>{t("closure.retry")}</Button>
            </div>
          </div>
        ) : null}
      </div>
    ) : view.unplaced > 0 ? (
      <p className="mut" style={{ margin: "10px 20px 0", fontSize: 13 }}>{t("api.unplaced", { count: view.unplaced })}</p>
    ) : null

  // ── Carreteras ─────────────────────────────────────────────────────────────────────────────────────────
  const saveRoad = async (road: Road): Promise<string | null> => {
    const draft: RoadDraft = {
      code: road.code,
      name: road.name,
      category: road.category,
      owner: road.owner,
      speed: road.requestedSpeed === null ? "" : String(road.requestedSpeed),
    }
    const viaId = view.refs.viaIdOf(road.id)
    const result =
      viaId === undefined
        ? await records.createRoad(draft)
        : await records.updateRoad(viaId, draft, view.refs.revisionOf("road", road.id) ?? "")
    return apiMessage(result)
  }

  // ── Inventario ─────────────────────────────────────────────────────────────────────────────────────────
  const changeAssetState = async (assetId: string, next: AssetState): Promise<string | null> => {
    const rev = view.refs.revisionOf("asset", assetId)
    if (!rev) return t("api.errors.generic")
    return apiMessage(await records.setAssetState(Number(assetId), next, rev))
  }
  const withdrawAsset = async (assetId: string): Promise<string | null> => {
    const rev = view.refs.revisionOf("asset", assetId)
    if (!rev) return t("api.errors.generic")
    const result = await records.withdrawAsset(Number(assetId), rev)
    return apiMessage(result)
  }
  /** A damaged or missing element gets one open report; an existing one is shown, not duplicated. */
  const reportAsset = async (assetId: string) => {
    const open = openIssueForAsset(net, assetId)
    if (open) {
      setIncidents((s) => ({ ...s, selectedId: open.id, creating: false, inspecting: false }))
      go("incidencias")
      return
    }
    const asset = net.assets.find((a) => a.id === assetId)
    if (!asset) return
    if (asset.state !== "damaged" && asset.state !== "missing") {
      setNotice(t("api.errors.noAnomaly"))
      return
    }
    const key = map.keys.get(asset.segmentId)
    if (!key) return
    const result = await records.reportIncident(
      { title: tk("reportTitle", { kind: tk(`kind.${asset.kind}`) }), priority: "normal", segmentId: asset.segmentId, assetId, detail: "", cutConfirmed: false },
      key,
      asset.state === "damaged" ? "danado" : "ausente",
    )
    if (!result.ok) {
      setNotice(apiMessage(result))
      return
    }
    setNotice(null)
    setIncidents((s) => ({ ...s, selectedId: String(result.data.id), creating: false, inspecting: false }))
    go("incidencias")
  }
  const openPart = (assetId: string, issueId: string | null) => {
    if (issueId) {
      setIncidents((s) => ({ ...s, selectedId: issueId, creating: false, inspecting: false }))
      go("incidencias")
      return
    }
    void reportAsset(assetId)
  }

  // ── Incidencias ────────────────────────────────────────────────────────────────────────────────────────
  const reportIssue = async (draft: IssueDraft) => {
    const key = map.keys.get(draft.segmentId)
    if (!key) return setNotice(t("api.errors.generic"))
    const result = await records.reportIncident(draft, key, null)
    if (!result.ok) return setNotice(apiMessage(result))
    setNotice(null)
    setIncidents((s) => ({ ...s, selectedId: String(result.data.id), creating: false }))
  }
  const advanceIssue = async (issueId: string, to: "pending" | "review" | "resolved") => {
    const issue = net.issues.find((i) => i.id === issueId)
    const action = issue ? issueActionFor(to, issue.state) : null
    const rev = view.refs.revisionOf("issue", issueId)
    if (!action || !rev) return setNotice(t("api.errors.generic"))
    const result = await records.transitionIncident(Number(issueId), action, rev)
    setNotice(apiMessage(result))
  }
  const confirmCut = async (issueId: string) => {
    const issue = net.issues.find((i) => i.id === issueId)
    const rev = view.refs.revisionOf("issue", issueId)
    const key = issue ? map.keys.get(issue.segmentId) : undefined
    if (!issue || !rev || !key) return setNotice(t("api.errors.generic"))
    const saved = await records.confirmIncidentCut(Number(issueId), rev)
    if (!saved.ok) return setNotice(apiMessage(saved))
    const out = await syncCutClosure(port, { issueId, key, confirmed: true, reason: issue.detail || issue.title })
    setNotice(closureMessage(out))
  }
  const createWork = (issueId: string) => {
    setWorks((s) => ({ ...s, selectedId: null, creating: true, issueId }))
    go("obras")
  }

  // ── Obras ──────────────────────────────────────────────────────────────────────────────────────────────
  const scheduleWork = async (draft: WorkDraft) => {
    const key = map.keys.get(draft.segmentId)
    if (!key) return setNotice(t("api.errors.generic"))
    const result = await records.scheduleWork(draft, key)
    if (!result.ok) return setNotice(apiMessage(result))
    setNotice(null)
    setWorks((s) => ({ ...s, selectedId: String(result.data.id), creating: false, issueId: null }))
  }
  /**
   * Transition first, then the closure: the API records the state, and only a successful transition moves the link.
   * Pausing keeps the cause; finishing and cancelling remove only this work's cause.
   */
  const transitionWork = async (workId: string, to: WorkTarget) => {
    const work = net.works.find((w) => w.id === workId)
    const rev = view.refs.revisionOf("work", workId)
    if (!work || !rev) return setNotice(t("api.errors.generic"))
    const result = await records.transitionWork(Number(workId), workActionFor(to, work.state), rev, to === "cancelled" ? work.reason : undefined)
    if (!result.ok) return setNotice(apiMessage(result))
    setNotice(null)
    const key = map.keys.get(work.segmentId)
    if (!work.closes || !key || to === "paused") return
    const out = await syncWorkClosure(port, {
      workId,
      key,
      closes: true,
      direction: work.closureDirection ?? "both",
      reason: work.reason,
      want: to === "active" ? "present" : "absent",
    })
    setNotice(closureMessage(out))
  }

  const ledgerOpen = (id: string) => {
    if (net.issues.some((i) => i.id === id)) {
      setIncidents((s) => ({ ...s, selectedId: id, creating: false, inspecting: false }))
      return go("incidencias")
    }
    if (net.works.some((w) => w.id === id)) {
      setWorks((s) => ({ ...s, selectedId: id, creating: false }))
      return go("obras")
    }
    if (net.assets.some((a) => a.id === id)) {
      setInventario((s) => ({ ...s, assetId: id, segmentId: null }))
      return go("inventario")
    }
    if (net.roads.some((r) => r.id === id)) {
      setCarreteras((s) => ({ ...s, roadId: id, editing: null }))
      return go("carreteras")
    }
    if (net.segments.some((s) => s.id === id)) return openPlan(id)
  }

  const exportJson = (json: string) => {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }))
    const a = document.createElement("a")
    a.href = url
    a.download = "red-viaria-historial.json"
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  let body: ReactNode
  switch (tab) {
    case "carreteras":
      body = (
        <CarreterasView
          net={net}
          state={carreteras}
          onChange={setCarreteras}
          idPrefix="gb-carreteras"
          onSaveRoad={saveRoad}
          onOpenSegment={openPlan}
        />
      )
      break
    case "inventario":
      body = (
        <InventarioView
          net={net}
          state={inventario}
          onChange={setInventario}
          idPrefix="gb-inventario"
          onChangeState={changeAssetState}
          onWithdraw={withdrawAsset}
          onOpenPart={openPart}
          onOpenSign={(signId) => router.push(`${pathname}?id=${signId}`, { scroll: false })}
        />
      )
      break
    case "incidencias":
      body = (
        <IncidentsView
          net={net}
          state={incidents}
          onChange={setIncidents}
          idPrefix="gb-incidencias"
          busy={records.busy}
          error={notice}
          onReport={reportIssue}
          onAdvance={advanceIssue}
          onConfirmCut={confirmCut}
          onCreateReport={(assetId) => void reportAsset(assetId)}
          onCreateWork={createWork}
          onOpenSegment={openPlan}
          onOpenWork={(workId) => {
            setWorks((s) => ({ ...s, selectedId: workId, creating: false }))
            go("obras")
          }}
          onOpenGps={openGps}
        />
      )
      break
    case "obras":
      body = (
        <WorksView
          net={net}
          state={works}
          onChange={setWorks}
          idPrefix="gb-obras"
          busy={records.busy}
          error={notice}
          onSchedule={scheduleWork}
          onTransition={transitionWork}
          onOpenSegment={openPlan}
        />
      )
      break
    case "historial":
      body = (
        <HistoryView
          net={net}
          state={history}
          onChange={setHistory}
          idPrefix="gb-historial"
          scopeLabel={t("history.scopeAll")}
          onOpenObject={ledgerOpen}
          onExport={exportJson}
        />
      )
      break
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {banner}
      {body}
    </div>
  )
}
