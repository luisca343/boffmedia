"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { ViewFrame } from "../ui/ViewFrame"
import { ViariaStatus } from "../ui/ViariaStatus"
import { RoadStatus } from "../ui/RoadStatus"
import { ClosureReview } from "../ui/ClosureReview"
import { RoundaboutDiagram } from "./RoundaboutDiagram"
import { Button, SelectField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Cause, Network, Node } from "@/app/smartrotom/gobierno/_types/viaria"
import { arrangeArms, announceableFor, isolatesOnClose, type ArmView } from "@/app/smartrotom/gobierno/_utils/viaria/roundabout"
import { cutsFor, closingFor } from "@/app/smartrotom/gobierno/_utils/viaria/causes"

export interface RotondasState {
  roundaboutId: string | null
  armId: string | null
}

export const initialRotondasState: RotondasState = { roundaboutId: null, armId: null }

/** The starting selection: the first roundabout of the network and its first arm, as the 84 opens one. */
export function startRotondas(net: Network): RotondasState {
  const ring = net.roundabouts[0]
  return { roundaboutId: ring?.id ?? null, armId: ring?.arms[0]?.segmentId ?? null }
}

export interface RotondasViewProps {
  net: Network
  state: RotondasState
  onChange: (next: RotondasState) => void
  idPrefix: string
  /** Opens or closes one arm. Returns a message when refused, null when applied. May answer later (a network write). */
  onSetArm?: (roundaboutId: string, armId: string, open: boolean, reason: string) => string | null | Promise<string | null>
  /** Sets the announced destination of an arm, or clears it (null). */
  onAnnounce?: (roundaboutId: string, armId: string, nodeId: string | null) => string | null
  onOpenMap?: (nodeId: string) => void
  onOpenGps?: (fromNodeId: string, toNodeId: string) => void
}

type Review = { mode: "close" | "open"; reason: string; error: string | null }

/**
 * The roundabouts of the network: one at a time, drawn with its arms in circulation order. The chosen arm is
 * filed on the side: its far end, road, state, the destination it announces, and whether closing it would
 * isolate the far end. Restricting or allowing an arm asks for a reason first. Hidden names are never shown.
 */
export function RotondasView({ net, state, onChange, idPrefix, onSetArm, onAnnounce, onOpenMap, onOpenGps }: RotondasViewProps) {
  const t = useTranslations("boletin.viaria.rotondas")
  const td = useTranslations("boletin.viaria.direction")
  const [review, setReview] = useState<Review | null>(null)
  const [announceTo, setAnnounceTo] = useState<string | null>(null)
  const [announceError, setAnnounceError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const ring = net.roundabouts.find((r) => r.id === (state.roundaboutId ?? net.roundabouts[0]?.id))
  const hub = ring ? net.nodes.find((n) => n.id === ring.nodeId) : undefined
  const entry = state.armId && ring?.arms.some((a) => a.segmentId === state.armId) ? state.armId : (ring?.arms[0]?.segmentId ?? null)
  const arms = ring ? arrangeArms(net, ring.id, entry) ?? [] : []
  const armView = arms.find((a) => a.segmentId === state.armId) ?? arms[0]
  const nodeLabel = (n: Node | undefined) => (n ? (n.advertised ? n.name : t("hiddenNode")) : t("unknown"))
  const far = (arm: ArmView) => net.nodes.find((n) => n.id === arm.otherNodeId)
  const announced = (arm: ArmView) => (arm.announcedNodeId ? net.nodes.find((n) => n.id === arm.announcedNodeId) : undefined)
  const armSeg = armView ? net.segments.find((s) => s.id === armView.segmentId) : undefined
  const reviewArm = review && armView ? armView : undefined
  const own = (c: Cause) => c.kind === "manual" && c.sourceId === ring?.id
  const remaining = reviewArm && armSeg ? [...closingFor(net, armSeg.id, "ab"), ...closingFor(net, armSeg.id, "ba")].filter((c, i, all) => all.indexOf(c) === i && !(review?.mode === "open" && own(c))) : []
  const cutRemains = reviewArm && armSeg ? cutsFor(net, armSeg.id, "ab").length > 0 || cutsFor(net, armSeg.id, "ba").length > 0 : false

  const header = (
    <>
      <SelectField
        label={t("selector")}
        value={ring?.id ?? ""}
        onChange={(v) => onChange({ roundaboutId: v, armId: null })}
        options={net.roundabouts.map((r) => ({ value: r.id, label: nodeLabel(net.nodes.find((n) => n.id === r.nodeId)) }))}
      />
      <span className="gb-grow" />
      {ring && onOpenMap && (
        <Button size="sm" onClick={() => onOpenMap(ring.nodeId)}>
          {t("openMap")}
        </Button>
      )}
    </>
  )

  const body = !ring ? (
    <p className="mut" style={{ margin: 0, padding: 24 }}>
      {t("none")}
    </p>
  ) : (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <RoundaboutDiagram
          arms={arms}
          selectedSegmentId={armView?.segmentId ?? null}
          onSelect={(segmentId) => {
            setAnnounceTo(null)
            setAnnounceError(null)
            onChange({ roundaboutId: ring.id, armId: segmentId })
          }}
          centre={t("centre")}
          centreSub={t("armsCount", { count: arms.length })}
          label={t("diagram", { name: nodeLabel(hub) })}
          idPrefix={idPrefix}
          labelFor={(arm) => {
            const f = far(arm)
            const title = f?.advertised ? f.name : t("hiddenNode")
            const selected = arm.segmentId === armView?.segmentId
            const sub = arm.entry ? (selected ? t("selectedAccess") : t("entry")) : `${t("exitN", { n: arm.exit ?? 0 })} · ${t(`armStatus.${arm.status}`)}`
            return { title, sub }
          }}
        />
      </div>
      <p className="mut" style={{ margin: 0, padding: "12px 20px", borderTop: "1px solid var(--h)", fontSize: 13 }}>
        {t("exitsNote")} <span className="block">{t("accessLimit")}</span>
      </p>
    </div>
  )

  const entryArm = arms.find((a) => a.entry)
  const isolates = armView && armSeg && !armView.entry && ring ? isolatesOnClose(net, ring.id, armSeg.id) : false
  const announceable = ring && armView && !armView.entry ? announceableFor(net, ring.id, armView.segmentId) : []
  const inspector = !ring || !armView ? (
    <p className="mut" style={{ margin: 0 }}>{t("selectHint")}</p>
  ) : (
    <div className="flex flex-col gap-5">
      <div>
        <p className="kick" style={{ margin: 0 }}>
          {t("accessKicker")}
        </p>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>
          {far(armView) ? nodeLabel(far(armView)) : t("unknown")}
        </h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>
          {armSeg ? net.roads.find((r) => r.id === armSeg.roadId)?.code ?? "—" : "—"} · {t("connection")} {hub ? nodeLabel(hub) : ""}
        </p>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1" style={{ margin: 0, padding: "11px 14px", background: "#f3edda", borderLeft: "3px solid #967224", fontSize: 14 }}>
        {armSeg && <RoadStatus status={armView.status} />}
        <span>{announced(armView) ? t("announces", { name: nodeLabel(announced(armView)) }) : t("noAnnounce")}</span>
      </p>
      {entryArm && (
        <section aria-labelledby={`${idPrefix}-exits`}>
          <h3 id={`${idPrefix}-exits`} className="h3" style={{ fontSize: 22, margin: "0 0 4px" }}>
            {t("exitsFrom", { name: nodeLabel(far(entryArm)) })}
          </h3>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {arms
              .filter((a) => !a.entry)
              .map((a) => (
                <li key={a.segmentId} style={{ borderBottom: "1px solid var(--h2)" }}>
                  <button
                    type="button"
                    aria-pressed={a.segmentId === armView.segmentId}
                    onClick={() => onChange({ roundaboutId: ring.id, armId: a.segmentId })}
                    className="flex w-full items-center justify-between gap-3 text-left"
                    style={{ padding: "12px 0" }}
                  >
                    <span className="flex min-w-0 flex-col">
                      <strong>
                        {t("exitN", { n: a.exit ?? 0 })} · {nodeLabel(far(a))}
                      </strong>
                      <small style={{ color: "var(--m)" }}>{announced(a) ? t("signFor", { name: nodeLabel(announced(a)) }) : t("noAnnounce")}</small>
                    </span>
                    <span className="flex items-center gap-1" style={{ whiteSpace: "nowrap" }}>
                      <RoadStatus status={a.status} />
                      <span aria-hidden="true">›</span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
      {!armView.entry && (
        <div className="flex flex-col gap-2" style={{ borderTop: "1px solid var(--h)", paddingTop: 14 }}>
          {onAnnounce && (
            <>
              <SelectField
                label={t("chooseAnnounce")}
                value={announceTo ?? armView.announcedNodeId ?? ""}
                onChange={(v) => setAnnounceTo(v)}
                options={[{ value: "", label: t("noAnnounce") }, ...announceable.map((n) => ({ value: n.id, label: n.name }))]}
                hint={t("announceHint")}
              />
              <div className="hstack" style={{ gap: 8 }}>
                <Button
                  size="sm"
                  tone="civ"
                  disabled={announceTo === null}
                  onClick={() => {
                    const err = onAnnounce(ring.id, armView.segmentId, announceTo ? announceTo : null)
                    setAnnounceError(err)
                    if (!err) setAnnounceTo(null)
                  }}
                >
                  {t("saveAnnounce")}
                </Button>
              </div>
              {announceError && <Why icon="warn">{announceError}</Why>}
            </>
          )}
        </div>
      )}
      {!armView.entry && isolates && armView.open && <Why icon="warn">{t("isolation")}</Why>}
      {!armView.entry && <p className="mut" style={{ margin: 0, fontStyle: "italic" }}>{t("armScopeNote")}</p>}
      {armView.entry && <p className="mut" style={{ margin: 0 }}>{t("entryNote")}</p>}
    </div>
  )

  // «Configurar acceso» opens the review of the one change the arm can take; the entry arm is never restricted here.
  const bar = ring && armView ? (
    <>
      {onSetArm && (
        <Button tone="pri" disabled={armView.entry} onClick={() => setReview({ mode: armView.open ? "close" : "open", reason: "", error: null })}>
          {t("configure")}
        </Button>
      )}
      {onOpenGps && ring && armView.announcedNodeId && (
        <Button onClick={() => onOpenGps(ring.nodeId, armView.announcedNodeId as string)}>{t("gpsButton")}</Button>
      )}
    </>
  ) : undefined

  return (
    <>
      <ViewFrame title={t("title")} sectionTitle={t("title")} header={header} body={body} inspector={inspector} bar={bar} inspectorLabel={t("inspector")} status={<ViariaStatus net={net} />} />
      {review && reviewArm && armSeg && ring && (
        <ClosureReview
          mode={review.mode}
          title={t("reviewTitle", { n: reviewArm.exit ?? 0 })}
          ends={[nodeLabel(hub), nodeLabel(far(reviewArm))]}
          directions={td("both")}
          scope={t("armScope")}
          version={net.version}
          reason={review.reason}
          onReasonChange={(reason) => setReview({ ...review, reason })}
          remaining={remaining}
          cutRemains={cutRemains}
          error={review.error}
          busy={busy}
          onConfirm={() => {
            if (!onSetArm || busy) return
            setBusy(true)
            void Promise.resolve(onSetArm(ring.id, reviewArm.segmentId, review.mode === "open", review.reason.trim())).then((err) => {
              setBusy(false)
              if (err) setReview((current) => (current ? { ...current, error: err } : current))
              else setReview(null)
            })
          }}
          onCancel={() => setReview(null)}
        />
      )}
    </>
  )
}
