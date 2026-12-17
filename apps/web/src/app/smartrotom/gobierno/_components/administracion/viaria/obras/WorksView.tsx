"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, SelectField, TextField, AreaField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { ViewFrame } from "../ui/ViewFrame"
import { ViariaStatus } from "../ui/ViariaStatus"
import { WorkStages } from "../ui/WorkStages"
import { segmentTitle } from "../ui/names"
import { PlanoMap } from "../plano/PlanoMap"
import { RoadStatus } from "../ui/RoadStatus"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { planTrip } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { validateWindow, type WorkDraft } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import { actionSlug } from "@/app/smartrotom/gobierno/_utils/viaria/actions"
import { FIT, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import type { Direction, Network, Work, WorkState } from "@/app/smartrotom/gobierno/_types/viaria"

export interface WorksViewState {
  selectedId: string | null
  creating: boolean
  /** The incident the new work starts from, preselected by «Crear obra» in Incidencias. */
  issueId?: string | null
  /** The view of the plan. Omitted = the whole network, fitted. */
  viewport?: Viewport
}

export const initialWorksState: WorksViewState = { selectedId: null, creating: false }

/** The transitions a state allows. Anything else is not offered, so an invalid step never reaches the domain. */
export const NEXT_STATES: Record<WorkState, WorkState[]> = {
  scheduled: ["active", "cancelled"],
  active: ["paused", "finished"],
  paused: ["active", "cancelled"],
  finished: [],
  cancelled: [],
}

/** The targets a control can ask for. A work never returns to «programada». */
export type WorkTarget = "active" | "paused" | "finished" | "cancelled"

export interface WorksViewProps {
  net: Network
  state: WorksViewState
  onChange: (state: WorksViewState) => void
  idPrefix: string
  busy?: boolean
  error?: string | null
  onSchedule: (draft: WorkDraft) => void
  onTransition: (workId: string, to: WorkTarget) => void
  onOpenSegment?: (segmentId: string) => void
}

/**
 * Obras: the plan with the numbered works, the file of the chosen work with its detour, the scheduling form and the
 * transitions in the fixed bar. Presentational: no clock, no request. The planned dates are informative and every
 * transition is a person's action.
 */
export function WorksView(p: WorksViewProps) {
  const t = useTranslations("boletin.viaria.works.view")
  const set = (patch: Partial<WorksViewState>) => p.onChange({ ...p.state, ...patch })
  const selected = p.net.works.find((w) => w.id === p.state.selectedId) ?? null
  const numberOf = (id: string) => String(p.net.works.findIndex((w) => w.id === id) + 1).padStart(2, "0")
  const count = (s: WorkState) => p.net.works.filter((w) => w.state === s).length

  const header = (
    <>
      <SelectField
        label={t("selector")}
        value={selected?.id ?? ""}
        onChange={(v) => set({ selectedId: v || null, creating: false })}
        options={[{ value: "", label: t("chooseOne") }, ...p.net.works.map((w) => ({ value: w.id, label: `${numberOf(w.id)} · ${w.title}` }))]}
      />
      <Button tone="pri" icon="plus" disabled={p.busy} onClick={() => set({ creating: true, selectedId: null })}>
        {t("newWork")}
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
      layers={{ inventory: false, incidents: false, works: true }}
      viewport={p.state.viewport ?? FIT}
      onViewport={(viewport) => set({ viewport })}
      onSelectSegment={(id) => {
        const w = p.net.works.find((x) => x.segmentId === id && x.state !== "finished" && x.state !== "cancelled")
        if (w) set({ selectedId: w.id, creating: false })
      }}
      onSelectNode={() => undefined}
      onSelectMark={(kind, id) => {
        if (kind === "work") set({ selectedId: id, creating: false })
      }}
      activeMark={selected ? { kind: "work", id: selected.id } : null}
    />
  )

  const inspector = (
    <>
      {p.error ? <p role="alert" className="mb-4 text-sm" style={{ color: "var(--bad)" }}>{p.error}</p> : null}
      {p.state.creating ? (
        <WorkForm net={p.net} idPrefix={p.idPrefix} busy={p.busy} initialIssueId={p.state.issueId ?? null} onSubmit={(d) => { p.onSchedule(d); set({ creating: false, issueId: null }) }} onCancel={() => set({ creating: false, issueId: null })} />
      ) : selected ? (
        <WorkFile net={p.net} work={selected} number={numberOf(selected.id)} onOpenSegment={p.onOpenSegment} />
      ) : (
        <p className="text-sm" style={{ color: "var(--m)" }}>{t("pickOne")}</p>
      )}
    </>
  )

  const next = selected && !p.state.creating ? NEXT_STATES[selected.state] : []
  const bar = selected && !p.state.creating && next.length > 0 ? (
    <>
      {next.includes("active") ? <Button id={`${p.idPrefix}-start`} tone="pri" disabled={p.busy} onClick={() => p.onTransition(selected.id, "active")}>{selected.state === "paused" ? t("actions.resume") : t("actions.start")}</Button> : null}
      {next.includes("paused") ? <Button id={`${p.idPrefix}-pause`} disabled={p.busy} onClick={() => p.onTransition(selected.id, "paused")}>{t("actions.pause")}</Button> : null}
      {next.includes("finished") ? <Button id={`${p.idPrefix}-finish`} tone="civ" disabled={p.busy} onClick={() => p.onTransition(selected.id, "finished")}>{t("actions.finish")}</Button> : null}
      {next.includes("cancelled") ? <Button id={`${p.idPrefix}-cancel`} tone="dan" disabled={p.busy} onClick={() => p.onTransition(selected.id, "cancelled")}>{t("actions.cancel")}</Button> : null}
    </>
  ) : undefined

  return (
    <ViewFrame
      title={t("title")}
      sectionTitle={t("sectionTitle")}
      header={header}
      body={body}
      footer={<span className="mono" style={{ fontSize: 14, color: "var(--m)" }}>{t("tally", { active: count("active"), scheduled: count("scheduled") })}</span>}
      inspector={inspector}
      bar={bar}
      inspectorLabel={t("title")}
      status={<ViariaStatus net={p.net} />}
    />
  )
}

function WorkFile({ net, work, number, onOpenSegment }: { net: Network; work: Work; number: string; onOpenSegment?: (segmentId: string) => void }) {
  const t = useTranslations("boletin.viaria.works.view")
  const ta = useTranslations("boletin.viaria.history.actions")
  const seg = net.segments.find((s) => s.id === work.segmentId)
  const issue = work.issueId ? net.issues.find((i) => i.id === work.issueId) : undefined
  const log = net.audit.filter((e) => e.targetId === work.id).sort((a, b) => b.version - a.version)
  // Detour preview between the segment's own ends: the direct plan, then the plan with this segment left out.
  const detour = seg ? planTrip(net, seg.from, seg.to, { omitSegmentId: seg.id }) : null
  const name = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id

  return (
    <article aria-labelledby={`${work.id}-title`} className="flex flex-col gap-5">
      <div>
        <p className="kick" style={{ margin: 0 }}>{t("detail.kicker", { n: number, state: t(`states.${work.state}`) })}</p>
        <h2 id={`${work.id}-title`} className="h2" style={{ margin: "4px 0 0" }}>{work.title}</h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>{work.startDate} → {work.endDate}</p>
      </div>

      <p style={{ margin: 0, padding: "12px 14px", background: "#f3edda", borderLeft: "3px solid #967224", fontSize: 15 }}>{work.reason}</p>

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-semibold">{seg ? segmentTitle(net, seg) : "—"}</span>
          {seg ? <RoadStatus status={segmentStatus(net, seg.id)} /> : null}
        </div>
        {seg && onOpenSegment ? <Button size="sm" onClick={() => onOpenSegment(seg.id)}>{`${t("openSegment")} ›`}</Button> : null}
      </div>

      <WorkStages state={work.state} closes={work.closes} />
      <p className="mut" style={{ margin: 0, fontSize: 14 }}>
        {issue ? t("fromIssue", { title: issue.title }) : t("manual")} · {work.closes ? t("closesYes") : t("closesNo")}
      </p>
      {work.state === "active" || work.state === "paused" ? <Why>{t("finishNote")}</Why> : null}

      <section aria-label={t("detourTitle")}>
        <h3 className="h3" style={{ fontSize: 22, margin: "0 0 6px" }}>{t("detourTitle")}</h3>
        {detour && detour.state === "ready" ? (
          <div style={{ background: "var(--g)", borderLeft: "4px solid var(--ok)", padding: "10px 14px" }}>
            <p style={{ margin: 0 }}><strong>{t("detourBlocks", { count: detour.trip.distance })}</strong></p>
            <p className="mut" style={{ margin: "4px 0 0", fontSize: 14 }}>{detour.trip.nodeIds.map(name).join(" → ")}</p>
          </div>
        ) : (
          <div style={{ background: "var(--g)", borderLeft: "4px solid var(--bad)", padding: "10px 14px" }}>
            <p style={{ margin: 0 }}><strong>{t("detourNone")}</strong></p>
            <p className="mut" style={{ margin: "4px 0 0", fontSize: 14 }}>{t("isolated")}</p>
          </div>
        )}
        <p className="mut" style={{ margin: "8px 0 0", fontStyle: "italic" }}>{t("closureNote")}</p>
      </section>

      <section aria-label={t("log")} className="flex flex-col gap-2 text-sm">
        <h3 className="h3" style={{ fontSize: 22, margin: 0 }}>{t("log")}</h3>
        {log.length === 0 ? <p style={{ color: "var(--m)", margin: 0 }}>{t("noLog")}</p> : null}
        {log.map((e) => (
          <p key={e.version} style={{ margin: 0 }}>
            <span className="mono">v{e.version}</span> · {e.at} · {ta(actionSlug(e.action))} · {e.actor}
          </p>
        ))}
      </section>
    </article>
  )
}

function WorkForm({ net, idPrefix, busy, initialIssueId, onSubmit, onCancel }: { net: Network; idPrefix: string; busy?: boolean; initialIssueId: string | null; onSubmit: (d: WorkDraft) => void; onCancel: () => void }) {
  const t = useTranslations("boletin.viaria.works.view")
  const tDirection = useTranslations("boletin.viaria.direction")
  const [title, setTitle] = React.useState("")
  const [segmentId, setSegmentId] = React.useState(net.segments[0]?.id ?? "")
  const [issueId, setIssueId] = React.useState(initialIssueId ?? "")
  const [closes, setCloses] = React.useState(true)
  const [direction, setDirection] = React.useState<Direction>("both")
  const [startDate, setStartDate] = React.useState("")
  const [endDate, setEndDate] = React.useState("")
  const [reason, setReason] = React.useState("")
  const [errors, setErrors] = React.useState<Partial<Record<"title" | "segment" | "dates" | "reason", string>>>({})
  const openIssues = net.issues.filter((i) => i.state !== "resolved")

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const window = validateWindow(startDate, endDate)
    const next: typeof errors = {}
    if (title.trim() === "") next.title = t("errors.title")
    if (segmentId === "") next.segment = t("errors.segment")
    if (window) next.dates = t(`errors.${window}`)
    if (reason.trim() === "") next.reason = t("errors.reason")
    setErrors(next)
    if (Object.keys(next).length > 0) return
    onSubmit({ title, segmentId, issueId: issueId || null, closes, closureDirection: direction, startDate, endDate, reason })
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4" aria-labelledby={`${idPrefix}-work-form`}>
      <h4 id={`${idPrefix}-work-form`} className="h3" style={{ margin: 0 }}>{t("form.title")}</h4>
      <TextField label={t("fields.title")} value={title} onChange={setTitle} error={errors.title ?? null} />
      <SelectField label={t("fields.segment")} value={segmentId} onChange={setSegmentId} options={net.segments.map((s) => ({ value: s.id, label: segmentTitle(net, s) }))} error={errors.segment ?? null} />
      <SelectField label={t("fields.origin")} value={issueId} onChange={setIssueId} options={[{ value: "", label: t("manual") }, ...openIssues.map((i) => ({ value: i.id, label: i.title }))]} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={closes} onChange={(e) => setCloses(e.target.checked)} />
        <span>{t("fields.closes")}</span>
      </label>
      {closes ? (
        <SelectField
          label={t("fields.closureDirection")}
          value={direction}
          onChange={(v) => setDirection(v as Direction)}
          options={(["both", "ab", "ba"] as const).map((v) => ({ value: v, label: tDirection(v) }))}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t("fields.start")} value={startDate} onChange={setStartDate} placeholder="2026-12-18" hint={t("hints.date")} error={errors.dates ?? null} />
        <TextField label={t("fields.end")} value={endDate} onChange={setEndDate} placeholder="2026-12-20" />
      </div>
      <AreaField label={t("fields.reason")} value={reason} onChange={setReason} error={errors.reason ?? null} />
      <div className="flex gap-2">
        <Button type="submit" tone="pri" disabled={busy}>{t("form.submit")}</Button>
        <Button onClick={onCancel}>{t("form.cancel")}</Button>
      </div>
    </form>
  )
}
