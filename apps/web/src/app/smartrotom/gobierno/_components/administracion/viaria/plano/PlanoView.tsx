"use client"

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ViewFrame } from "../ui/ViewFrame"
import { RoadLegend } from "../ui/RoadLegend"
import { ClosureReview } from "../ui/ClosureReview"
import { PlanoMap, type MarkKind, type PlanoLayers } from "./PlanoMap"
import { ViariaStatus } from "../ui/ViariaStatus"
import { PlanoIndex } from "./PlanoIndex"
import { SegmentFile } from "./SegmentFile"
import { NodeFile } from "./NodeFile"
import { RouteComparison } from "./RouteComparison"
import { Button, Chip, Seg, SelectField } from "@/app/smartrotom/gobierno/_components/boletin"
import { Icon } from "@/app/smartrotom/gobierno/_components/boletin/Icon"
import type { Cause, Direction, Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { isClosed, isPassable, cutsFor } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { planTrip, type TripPlan } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { FIT, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

export interface PlanoState {
  segmentId: string | null
  nodeId: string | null
  origin: string | null
  destination: string | null
  layers: PlanoLayers
  viewport: Viewport
  /** The list alternative to the map. */
  list: boolean
  /** The decorative ground of the plan («Relieve»). */
  relief: boolean
}

export const initialPlanoState: PlanoState = {
  segmentId: null,
  nodeId: null,
  origin: null,
  destination: null,
  layers: { inventory: true, incidents: false, works: true },
  viewport: FIT,
  list: false,
  relief: true,
}

/**
 * The starting state of the plan, as the 84 opens it: the segment that matters most (a closure or a physical cut,
 * else the first one), the trip from the first junction to the last. Empty when the network has no segments.
 */
export function startPlano(net: Network): PlanoState {
  const first = net.segments.find((s) => segmentStatus(net, s.id) === "closed" || cutsFor(net, s.id, "ab").length > 0 || cutsFor(net, s.id, "ba").length > 0) ?? net.segments[0]
  const ends = net.nodes.length > 1 ? [net.nodes[0].id, net.nodes[net.nodes.length - 1].id] : [null, null]
  return { ...initialPlanoState, segmentId: first?.id ?? null, origin: ends[0], destination: ends[1] }
}

/** What the operator confirmed. The parent applies it as one committed action, or refuses it with a message. */
export interface CloseRequest {
  mode: "close" | "open"
  segmentId: string
  direction: Direction
  reason: string
  /** For a reopening: the one cause the operator chose to lift. Absent when the segment has only one to lift. */
  causeId?: string
}

export interface PlanoViewProps {
  net: Network
  state: PlanoState
  onChange: (next: PlanoState) => void
  /** Unique per instance: it prefixes the SVG ids of the map. */
  idPrefix: string
  onAssignRoad?: (segmentId: string, roadId: string) => void
  onSetAdvertised?: (nodeId: string, advertised: boolean) => void
  /** Returns a message when the change is refused; null when it was applied. May answer later (a network write). */
  onCloseChange?: (request: CloseRequest) => string | null | Promise<string | null>
  onOpenSource?: (sourceId: string) => void
  onOpenMark?: (kind: MarkKind, id: string) => void
}

type Review = { mode: "close" | "open"; segmentId: string; direction: Direction; reason: string; error: string | null; causeId: string | null }

/**
 * The plan of the network: map or list, the layers, the file of the chosen segment or node, the simulated trip
 * between two ends, and the closure review. A closure is previewed in the comparison and applied only when
 * the review is confirmed.
 */
export function PlanoView({ net, state, onChange, idPrefix, onAssignRoad, onSetAdvertised, onCloseChange, onOpenSource, onOpenMark }: PlanoViewProps) {
  const t = useTranslations("boletin.viaria.plano")
  const tr = useTranslations("boletin.viaria.route")
  const td = useTranslations("boletin.viaria.direction")
  const [review, setReview] = useState<Review | null>(null)
  const [busy, setBusy] = useState(false)
  const tc = useTranslations("boletin.viaria.cause")
  const [direction, setDirection] = useState<Direction>("both")
  const simRef = useRef<HTMLElement>(null)

  const set = (patch: Partial<PlanoState>) => onChange({ ...state, ...patch })
  const nodeName = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id
  const segment = state.segmentId ? net.segments.find((s) => s.id === state.segmentId) : undefined
  const closed = segment ? isClosed(net, segment.id, "ab") || isClosed(net, segment.id, "ba") : false

  const plan: TripPlan | null = state.origin && state.destination ? planTrip(net, state.origin, state.destination) : null
  const detour: TripPlan | null =
    segment && plan && isPassable(net, segment.id, "ab") && state.origin && state.destination
      ? planTrip(net, state.origin, state.destination, { omitSegmentId: segment.id })
      : null
  const route = plan?.state === "ready" ? plan.trip.segmentIds : []
  const alternative = detour?.state === "ready" ? detour.trip.segmentIds : []


  const openReview = (mode: "close" | "open") => {
    if (!segment) return
    const liftableIds = net.causes.filter((c) => c.segmentId === segment.id && isLiftable(c.kind)).map((c) => c.id)
    setReview({ mode, segmentId: segment.id, direction: mode === "close" ? direction : "both", reason: "", error: null, causeId: liftableIds[0] ?? null })
  }

  const confirm = async () => {
    if (!review || !onCloseChange || busy) return
    setBusy(true)
    const error = await onCloseChange({
      mode: review.mode,
      segmentId: review.segmentId,
      direction: review.direction,
      reason: review.reason.trim(),
      causeId: review.causeId ?? undefined,
    })
    setBusy(false)
    if (error) setReview((current) => (current ? { ...current, error } : current))
    else setReview(null)
  }

  const reviewSegment = review ? net.segments.find((s) => s.id === review.segmentId) : undefined
  const remaining = review && review.mode === "open" ? net.causes.filter((c) => c.segmentId === review.segmentId && !isLiftable(c.kind)) : []
  const liftable = review && review.mode === "open" ? net.causes.filter((c) => c.segmentId === review.segmentId && isLiftable(c.kind)) : []
  const causeLabel = (c: Cause) => `${tc(c.kind)}${c.reason ? " · " + c.reason : ""}`
  const cutRemains = review && review.mode === "open" ? cutsFor(net, review.segmentId, "ab").length > 0 || cutsFor(net, review.segmentId, "ba").length > 0 : false

  const header = (
    <>
      <Seg
        label={t("view")}
        value={state.list ? "list" : "map"}
        onChange={(v) => set({ list: v === "list" })}
        options={[
          { id: "map", label: t("viewMap") },
          { id: "list", label: t("viewList") },
        ]}
      />
      <button type="button" aria-pressed={state.relief} className="flex items-center gap-2" style={{ fontSize: 14, color: state.relief ? "var(--ok)" : "var(--m)", fontWeight: state.relief ? 700 : 500 }} onClick={() => set({ relief: !state.relief })}>
        <Icon name="mapa" />
        {t("relief")}
      </button>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("layers")}>
        {(["inventory", "incidents", "works"] as const).map((k) => (
          <Chip key={k} pressed={state.layers[k]} onClick={() => set({ layers: { ...state.layers, [k]: !state.layers[k] } })}>
            {t(`layer.${k}`)}
          </Chip>
        ))}
      </div>
      <span className="gb-grow" />
      <SelectField
        label={t("jump")}
        value={segment?.id ?? state.nodeId ?? ""}
        onChange={(v) => {
          if (!v) set({ segmentId: null, nodeId: null })
          else if (net.segments.some((s) => s.id === v)) set({ segmentId: v, nodeId: null })
          else set({ nodeId: v, segmentId: null })
        }}
        options={[
          { value: "", label: t("chooseItem") },
          ...net.segments.map((s) => ({ value: s.id, label: `${nodeName(s.from)} – ${nodeName(s.to)} · ${s.length} bq` })),
        ]}
      />
    </>
  )

  const body = state.list ? (
    <PlanoIndex
      net={net}
      selectedSegmentId={state.segmentId}
      selectedNodeId={state.nodeId}
      onSelectSegment={(id) => set({ segmentId: id, nodeId: null })}
      onSelectNode={(id) => set({ nodeId: id, segmentId: null })}
    />
  ) : (
    <PlanoMap
      net={net}
      idPrefix={idPrefix}
      label={t("mapLabel")}
      selectedSegmentId={state.segmentId}
      selectedNodeId={state.nodeId}
      route={route}
      alternative={alternative}
      layers={state.layers}
      viewport={state.viewport}
      terrain={state.relief}
      onViewport={(viewport) => set({ viewport })}
      onSelectSegment={(id) => set({ segmentId: id, nodeId: null })}
      onSelectNode={(id) => set({ nodeId: id, segmentId: null })}
      onSelectMark={onOpenMark}
    />
  )

  const inspector = (
    <div className="flex flex-col gap-6">
      {segment && <SegmentFile net={net} segmentId={segment.id} onAssignRoad={onAssignRoad ? (roadId) => onAssignRoad(segment.id, roadId) : undefined} onOpenSource={onOpenSource} />}
      {!segment && state.nodeId && (
        <NodeFile
          net={net}
          nodeId={state.nodeId}
          onSetAdvertised={onSetAdvertised ? (v) => onSetAdvertised(state.nodeId as string, v) : undefined}
          onUseAs={(role) => set(role === "origin" ? { origin: state.nodeId, nodeId: state.nodeId } : { destination: state.nodeId, nodeId: state.nodeId })}
          onSelectSegment={(id) => set({ segmentId: id, nodeId: null })}
        />
      )}
      {!segment && !state.nodeId && <p className="mut" style={{ margin: 0 }}>{t("selectHint")}</p>}

      <section ref={simRef} aria-labelledby={`${idPrefix}-sim`} className="flex flex-col gap-3" style={{ borderTop: "1px solid var(--h)", paddingTop: 16, scrollMarginTop: 8 }}>
        <h3 id={`${idPrefix}-sim`} className="h3" style={{ fontSize: 22, margin: 0 }}>
          {segment ? t("impact") : t("simulation")}
        </h3>
        {segment && !closed && onCloseChange && (
          <Seg
            label={t("closureDirection")}
            value={direction}
            onChange={(v) => setDirection(v as Direction)}
            options={[
              { id: "both", label: td("both") },
              { id: "ab", label: td("ab") },
              { id: "ba", label: td("ba") },
            ]}
          />
        )}
        <div className="grid gap-3" style={{ gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)", alignItems: "end" }}>
          <SelectField label={tr("origin")} value={state.origin ?? ""} onChange={(v) => set({ origin: v || null })} options={nodeOptions(net, t("chooseItem"))} />
          <Button size="sm" aria-label={tr("swap")} onClick={() => set({ origin: state.destination, destination: state.origin })}>
            ⇄
          </Button>
          <SelectField label={tr("destination")} value={state.destination ?? ""} onChange={(v) => set({ destination: v || null })} options={nodeOptions(net, t("chooseItem"))} />
        </div>
        {plan ? (
          <RouteComparison net={net} current={plan} detour={detour} detourLabel={tr("detourPreview")} />
        ) : (
          <p className="mut" style={{ margin: 0 }}>
            {tr("pickBoth")}
          </p>
        )}
        {segment && closed && <p className="mut" style={{ margin: 0 }}>{t("alreadyClosed")}</p>}
      </section>
    </div>
  )

  // The 84's two actions: «Ver itinerario» brings the trip into view, «Cerrar tramo» (or «Reabrir») asks first.
  const bar = segment ? (
    <>
      <Button onClick={() => simRef.current?.scrollIntoView({ block: "start", behavior: "smooth" })}>{t("viewRoute")}</Button>
      {onCloseChange &&
        (closed ? (
          <Button tone="pri" onClick={() => openReview("open")}>
            {t("reopen")}
          </Button>
        ) : (
          <Button tone="dan" onClick={() => openReview("close")}>
            {t("close")}
          </Button>
        ))}
    </>
  ) : undefined

  return (
    <>
      <ViewFrame
        title={t("title")}
        header={header}
        body={body}
        footer={<RoadLegend />}
        inspector={inspector}
        bar={bar}
        inspectorLabel={t("inspector")}
        status={<ViariaStatus net={net} />}
      />
      {review && reviewSegment && (
        <ClosureReview
          mode={review.mode}
          title={`${nodeName(reviewSegment.from)} – ${nodeName(reviewSegment.to)}`}
          ends={[nodeName(reviewSegment.from), nodeName(reviewSegment.to)]}
          directions={td(review.direction)}
          scope={review.direction === "both" ? t("scopeFull") : t("scopeOneWay")}
          version={net.version}
          reason={review.reason}
          onReasonChange={(reason) => setReview({ ...review, reason })}
          remaining={remaining}
          cutRemains={cutRemains}
          choices={liftable.map((c) => ({ value: c.id, label: causeLabel(c) }))}
          choice={review.causeId}
          onChoiceChange={(causeId) => setReview({ ...review, causeId })}
          busy={busy}
          error={review.error}
          onConfirm={() => void confirm()}
          onCancel={() => setReview(null)}
        />
      )}
    </>
  )
}

/** Causes that reopening lifts. Works, issues and physical cuts keep their own file and stay in place. */
export function isLiftable(kind: Cause["kind"]): boolean {
  return kind === "manual" || kind === "legacy"
}

function nodeOptions(net: Network, placeholder: string) {
  return [{ value: "", label: placeholder }, ...net.nodes.map((n) => ({ value: n.id, label: n.advertised ? n.name : n.code }))]
}
