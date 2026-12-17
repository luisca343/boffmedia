"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Dot, SelectField, TextField, AreaField, Tag, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { ViewFrame } from "../ui/ViewFrame"
import { ViariaStatus } from "../ui/ViariaStatus"
import { RoadStatus } from "../ui/RoadStatus"
import { WorkStages } from "../ui/WorkStages"
import { segmentTitle } from "../ui/names"
import { PlanoMap } from "../plano/PlanoMap"
import type { InspectionScope } from "@/app/smartrotom/gobierno/_utils/viaria/inspection"
import { inspectScope, scopeKey } from "@/app/smartrotom/gobierno/_utils/viaria/inspection"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { openWorksFor } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import { planTrip } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { FIT, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import type { Issue, IssuePriority, IssueState, Network } from "@/app/smartrotom/gobierno/_types/viaria"
import type { IssueDraft } from "@/app/smartrotom/gobierno/_utils/viaria/issues"

export interface IncidentsViewState {
  selectedId: string | null
  /** Shows the report form instead of the selected report. */
  creating: boolean
  /** The scope the reviewer chose; null means the first segment of the network. */
  scope: InspectionScope | null
  /** The scope key of the last inspection that was run, or null when none has run. */
  inspected: string | null
  /** Shows the inspection in the inspector, as the 84 opens it from «Inspeccionar». */
  inspecting?: boolean
  /** The view of the plan. Omitted = the whole network, fitted. */
  viewport?: Viewport
}

export const initialIncidentsState: IncidentsViewState = { selectedId: null, creating: false, scope: null, inspected: null, inspecting: false }

export interface IncidentsViewProps {
  net: Network
  state: IncidentsViewState
  onChange: (state: IncidentsViewState) => void
  idPrefix: string
  busy?: boolean
  error?: string | null
  onReport: (draft: IssueDraft) => void
  onAdvance: (issueId: string, to: IssueState) => void
  onConfirmCut: (issueId: string) => void
  /** Opens a work for the report: the Obras form starts with the incident chosen. */
  onCreateWork?: (issueId: string) => void
  onCreateReport: (assetId: string) => void
  onOpenSegment?: (segmentId: string) => void
  onOpenWork?: (workId: string) => void
  onOpenGps?: (segmentId: string) => void
}

/**
 * Incidencias: the plan with the numbered reports, the chosen report in the inspector with its route between the
 * ends, and the inspection of a scope behind «Inspeccionar». Presentational: the data comes in typed, every change
 * goes out through a callback. Nothing here reads or writes a server.
 */
export function IncidentsView(p: IncidentsViewProps) {
  const t = useTranslations("boletin.viaria.incidents")
  const selected = p.net.issues.find((i) => i.id === p.state.selectedId) ?? null
  const set = (patch: Partial<IncidentsViewState>) => p.onChange({ ...p.state, ...patch })
  const numberOf = (id: string) => String(p.net.issues.findIndex((i) => i.id === id) + 1).padStart(2, "0")
  const count = (s: IssueState) => p.net.issues.filter((i) => i.state === s).length
  const blocked = selected !== null && selected.state === "review" && openWorksFor(p.net, selected.id).length > 0

  const header = (
    <>
      <SelectField
        label={t("selector")}
        value={selected?.id ?? ""}
        onChange={(v) => set({ selectedId: v || null, creating: false, inspecting: false })}
        options={[{ value: "", label: t("chooseOne") }, ...p.net.issues.map((i) => ({ value: i.id, label: `${numberOf(i.id)} · ${i.title}` }))]}
      />
      <Button disabled={p.busy} onClick={() => set({ inspecting: !p.state.inspecting, creating: false })} aria-pressed={p.state.inspecting === true}>
        {t("inspect.run")}
      </Button>
      <Button tone="pri" icon="plus" onClick={() => set({ creating: true, selectedId: null, inspecting: false })} disabled={p.busy}>
        {t("newIncident")}
      </Button>
    </>
  )

  const body = (
    <PlanoMap
      net={p.net}
      idPrefix={`${p.idPrefix}-map`}
      label={t("mapLabel")}
      selectedSegmentId={selected?.segmentId ?? null}
      selectedNodeId={null}
      route={[]}
      alternative={[]}
      layers={{ inventory: false, incidents: true, works: false }}
      viewport={p.state.viewport ?? FIT}
      onViewport={(viewport) => set({ viewport })}
      onSelectSegment={(id) => {
        const first = p.net.issues.find((i) => i.segmentId === id && i.state !== "resolved")
        if (first) set({ selectedId: first.id, creating: false, inspecting: false })
      }}
      onSelectNode={() => undefined}
      onSelectMark={(kind, id) => {
        if (kind === "issue") set({ selectedId: id, creating: false, inspecting: false })
      }}
      activeMark={selected ? { kind: "issue", id: selected.id } : null}
    />
  )

  const inspector = (
    <>
      {p.error ? <p role="alert" className="mb-4 text-sm" style={{ color: "var(--bad)" }}>{p.error}</p> : null}
      {p.state.creating ? (
        <ReportForm net={p.net} idPrefix={p.idPrefix} busy={p.busy} onSubmit={(d) => { p.onReport(d); set({ creating: false }) }} onCancel={() => set({ creating: false })} />
      ) : p.state.inspecting ? (
        <InspectionPanel net={p.net} state={p.state} onChange={set} idPrefix={p.idPrefix} onCreateReport={p.onCreateReport} busy={p.busy} />
      ) : selected ? (
        <IssueDetail net={p.net} issue={selected} number={numberOf(selected.id)} idPrefix={p.idPrefix} onOpenSegment={p.onOpenSegment} onOpenWork={p.onOpenWork} onOpenGps={p.onOpenGps} blocked={blocked} />
      ) : (
        <p className="text-sm" style={{ color: "var(--m)" }}>{t("pickOne")}</p>
      )}
    </>
  )

  const bar = selected && !p.state.creating && !p.state.inspecting ? (
    <>
      {selected.state !== "resolved" && p.onCreateWork ? (
        <Button id={`${p.idPrefix}-work`} disabled={p.busy} onClick={() => p.onCreateWork?.(selected.id)}>{t("actions.createWork")}</Button>
      ) : null}
      {selected.state === "pending" ? (
        <Button id={`${p.idPrefix}-review`} disabled={p.busy} onClick={() => p.onAdvance(selected.id, "review")}>{t("actions.review")}</Button>
      ) : null}
      {selected.state === "review" ? (
        <Button id={`${p.idPrefix}-resolve`} tone="pri" disabled={p.busy || blocked} onClick={() => p.onAdvance(selected.id, "resolved")}>{t("actions.resolve")}</Button>
      ) : null}
      {selected.state === "resolved" ? (
        <Button id={`${p.idPrefix}-reopen`} disabled={p.busy} onClick={() => p.onAdvance(selected.id, "pending")}>{t("actions.reopen")}</Button>
      ) : null}
      {!selected.cutConfirmed && selected.state !== "resolved" ? (
        <Button id={`${p.idPrefix}-cut`} tone="dan" disabled={p.busy} onClick={() => p.onConfirmCut(selected.id)}>{t("actions.confirmCut")}</Button>
      ) : null}
    </>
  ) : undefined

  return (
    <ViewFrame
      title={t("title")}
      sectionTitle={t("sectionTitle")}
      header={header}
      body={body}
      footer={<span className="mono" style={{ fontSize: 14, color: "var(--m)" }}>{t("tally", { pending: count("pending"), review: count("review"), resolved: count("resolved") })}</span>}
      inspector={inspector}
      bar={bar}
      inspectorLabel={t("title")}
      status={<ViariaStatus net={p.net} />}
    />
  )
}

/** The chosen report as the 84 files it: kicker with the number and state, title, description, its segment and route. */
function IssueDetail({
  net,
  issue,
  number,
  idPrefix,
  onOpenSegment,
  onOpenWork,
  onOpenGps,
  blocked,
}: {
  net: Network
  issue: Issue
  number: string
  idPrefix: string
  onOpenSegment?: (segmentId: string) => void
  onOpenWork?: (workId: string) => void
  onOpenGps?: (segmentId: string) => void
  blocked: boolean
}) {
  const t = useTranslations("boletin.viaria.incidents")
  const linked = net.works.filter((w) => w.issueId === issue.id)
  const open = openWorksFor(net, issue.id)
  const seg = net.segments.find((s) => s.id === issue.segmentId)
  const asset = issue.assetId ? net.assets.find((a) => a.id === issue.assetId) : undefined
  const trip = seg ? planTrip(net, seg.from, seg.to, { omitSegmentId: seg.id }) : null
  const name = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id

  return (
    <article aria-labelledby={`${idPrefix}-detail-title`} className="flex flex-col gap-5">
      <div>
        <p className="kick" style={{ margin: 0 }}>{t("detail.kicker", { n: number, state: t(`state.${issue.state}`) })}</p>
        <h2 id={`${idPrefix}-detail-title`} className="h2" style={{ margin: "4px 0 0" }}>{issue.title}</h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>
          {t(`priority.${issue.priority}`)} · {issue.cutConfirmed ? t("detail.cut") : t("detail.noCut")}
        </p>
      </div>

      <p style={{ margin: 0, padding: "12px 14px", background: "#f3edda", borderLeft: "3px solid #967224", fontSize: 15 }}>{issue.detail || t("noDetail")}</p>

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-semibold">{seg ? segmentTitle(net, seg) : "—"}</span>
          {seg ? <RoadStatus status={segmentStatus(net, seg.id)} /> : null}
          {asset ? <span className="mut" style={{ fontSize: 13 }}>{t("asset")}: {asset.id}</span> : null}
        </div>
        {seg && onOpenSegment ? <Button size="sm" onClick={() => onOpenSegment(seg.id)}>{`${t("openSegment")} ›`}</Button> : null}
      </div>

      <section aria-labelledby={`${idPrefix}-route`}>
        <h3 id={`${idPrefix}-route`} className="h3" style={{ fontSize: 22, margin: "0 0 6px" }}>{t("detail.route")}</h3>
        {trip && trip.state === "ready" ? (
          <div style={{ background: "var(--g)", borderLeft: "4px solid var(--ok)", padding: "10px 14px" }}>
            <p style={{ margin: 0 }}><strong>{t("detail.routeBlocks", { count: trip.trip.distance })}</strong></p>
            <p className="mut" style={{ margin: "4px 0 0", fontSize: 14 }}>{trip.trip.nodeIds.map(name).join(" → ")}</p>
          </div>
        ) : (
          <div style={{ background: "var(--g)", borderLeft: "4px solid var(--bad)", padding: "10px 14px" }}>
            <p style={{ margin: 0 }}><strong>{t("detail.noRoute")}</strong></p>
            <p className="mut" style={{ margin: "4px 0 0", fontSize: 14 }}>{t("detail.isolated")}</p>
          </div>
        )}
      </section>

      {seg && onOpenGps ? (
        <Button size="sm" onClick={() => onOpenGps(seg.id)}>{`${t("consultGps")} ›`}</Button>
      ) : null}

      {blocked ? <Why>{t("blocked", { works: open.map((w) => w.title).join(", ") })}</Why> : null}

      <section aria-label={t("links")} className="flex flex-col gap-2">
        <h3 className="h3" style={{ fontSize: 22, margin: 0 }}>{t("links")}</h3>
        {linked.length === 0 ? <p className="text-sm" style={{ color: "var(--m)", margin: 0 }}>{t("noWorks")}</p> : null}
        {linked.map((w) => (
          <div key={w.id} className="flex flex-wrap items-center gap-3">
            <span className="text-sm">{w.title}</span>
            <WorkStages state={w.state} closes={w.closes} />
            {onOpenWork ? <Button size="sm" onClick={() => onOpenWork(w.id)}>{t("openWork")}</Button> : null}
          </div>
        ))}
      </section>
    </article>
  )
}

function ReportForm({ net, idPrefix, busy, onSubmit, onCancel }: { net: Network; idPrefix: string; busy?: boolean; onSubmit: (d: IssueDraft) => void; onCancel: () => void }) {
  const t = useTranslations("boletin.viaria.incidents")
  const [title, setTitle] = React.useState("")
  const [priority, setPriority] = React.useState<IssuePriority>("normal")
  const [segmentId, setSegmentId] = React.useState(net.segments[0]?.id ?? "")
  const [assetId, setAssetId] = React.useState("")
  const [detail, setDetail] = React.useState("")
  const [evidence, setEvidence] = React.useState("")
  const [cut, setCut] = React.useState(false)
  const [errors, setErrors] = React.useState<{ title?: string; segment?: string }>({})
  const assets = net.assets.filter((a) => a.segmentId === segmentId && a.state !== "removed")

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const next = { title: title.trim() === "" ? t("errors.title") : undefined, segment: segmentId === "" ? t("errors.segment") : undefined }
    setErrors(next)
    if (next.title || next.segment) return
    const text = [detail.trim(), evidence.trim() ? t("evidencePrefix", { evidence: evidence.trim() }) : ""].filter(Boolean).join("\n")
    onSubmit({ title, priority, segmentId, assetId: assetId || null, detail: text, cutConfirmed: cut })
  }

  return (
    <form onSubmit={submit} aria-labelledby={`${idPrefix}-form-title`} className="flex flex-col gap-4" noValidate>
      <h4 id={`${idPrefix}-form-title`} className="h3" style={{ margin: 0 }}>{t("form.title")}</h4>
      <TextField label={t("fields.title")} value={title} onChange={setTitle} error={errors.title ?? null} maxLength={120} />
      <SelectField
        label={t("fields.priority")}
        value={priority}
        onChange={(v) => setPriority(v as IssuePriority)}
        options={(["urgent", "high", "normal"] as const).map((v) => ({ value: v, label: t(`priority.${v}`) }))}
      />
      <SelectField label={t("fields.segment")} value={segmentId} onChange={(v) => { setSegmentId(v); setAssetId("") }} options={net.segments.map((s) => ({ value: s.id, label: segmentTitle(net, s) }))} error={errors.segment ?? null} />
      <SelectField label={t("fields.asset")} value={assetId} onChange={setAssetId} options={[{ value: "", label: t("assetNone") }, ...assets.map((a) => ({ value: a.id, label: a.id }))]} />
      <AreaField label={t("fields.description")} value={detail} onChange={setDetail} />
      <TextField label={t("fields.evidence")} value={evidence} onChange={setEvidence} hint={t("hints.evidence")} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={cut} onChange={(e) => setCut(e.target.checked)} />
        <span>
          {t("fields.cut")}
          <span className="block" style={{ color: "var(--m)" }}>{t("hints.cut")}</span>
        </span>
      </label>
      <div className="flex gap-2">
        <Button type="submit" tone="pri" disabled={busy}>{t("form.submit")}</Button>
        <Button onClick={onCancel}>{t("form.cancel")}</Button>
      </div>
    </form>
  )
}

function InspectionPanel({ net, state, onChange, idPrefix, onCreateReport, busy }: { net: Network; state: IncidentsViewState; onChange: (s: IncidentsViewState) => void; idPrefix: string; onCreateReport: (assetId: string) => void; busy?: boolean }) {
  const t = useTranslations("boletin.viaria.incidents")
  const scope: InspectionScope = state.scope ?? (net.segments[0] ? { kind: "segment", segmentId: net.segments[0].id } : { kind: "road", roadId: net.roads[0]?.id ?? "" })
  const result = state.inspected === scopeKey(scope) ? inspectScope(net, scope) : null
  const targets = scope.kind === "segment" ? net.segments.map((s) => ({ value: s.id, label: segmentTitle(net, s) })) : net.roads.map((r) => ({ value: r.id, label: r.code }))

  return (
    <section aria-labelledby={`${idPrefix}-insp-title`} className="flex flex-col gap-3">
      <h4 id={`${idPrefix}-insp-title`} className="h3" style={{ margin: 0 }}>{t("inspect.title")}</h4>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label={t("inspect.kind")}
          value={scope.kind}
          onChange={(v) => onChange({ ...state, scope: v === "road" ? { kind: "road", roadId: net.roads[0]?.id ?? "" } : { kind: "segment", segmentId: net.segments[0]?.id ?? "" } })}
          options={[{ value: "segment", label: t("inspect.segment") }, { value: "road", label: t("inspect.road") }]}
        />
        <SelectField
          label={t("inspect.target")}
          value={scope.kind === "segment" ? scope.segmentId : scope.roadId}
          onChange={(v) => onChange({ ...state, scope: scope.kind === "segment" ? { kind: "segment", segmentId: v } : { kind: "road", roadId: v } })}
          options={targets}
        />
        <Button id={`${idPrefix}-run-insp`} disabled={busy} onClick={() => onChange({ ...state, scope, inspected: scopeKey(scope) })}>{t("inspect.run")}</Button>
      </div>

      {result === null ? (
        <Why>{t("inspect.pending")}</Why>
      ) : (
        <div className="flex flex-col gap-2 text-sm">
          <p>{t("inspect.reviewed", { count: result.reviewed.length })}</p>
          {result.anomalies.length === 0 ? (
            <p>{t("inspect.noAnomaly", { count: result.reviewed.length })}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {result.anomalies.map(({ asset, reported }) => (
                <li key={asset.id} className="flex flex-wrap items-center gap-3">
                  <Dot on={!reported} />
                  <span>{t("inspect.anomaly", { id: asset.id, state: t(`assetState.${asset.state}`) })}</span>
                  {reported ? (
                    <Tag tone="neu">{t("inspect.alreadyReported")}</Tag>
                  ) : (
                    <Button size="sm" onClick={() => onCreateReport(asset.id)} disabled={busy}>{t("inspect.openReport")}</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
