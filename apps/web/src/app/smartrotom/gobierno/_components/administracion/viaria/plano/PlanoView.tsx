"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { MapPin, PlanPoint, Size } from "@/components/smartrotom/vial"
import { Icon } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { issueKey, needsCare, signItems, workKey } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { placeOn, tripLine, withoutCauses } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import { planTrip } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { isOpenWork } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import type { Goto, PlanLayer, PlanPick, ViariaState } from "../state"
import { useNames, ViariaMap } from "../ui"
import { CloseDialog } from "./CloseDialog"
import { FindOnPlan } from "./FindOnPlan"
import { NodeFile } from "./NodeFile"
import { SegmentFile } from "./SegmentFile"
import { TripFile } from "./TripFile"

/** Where most of the network is. The far ends stay a drag away, so its heart is readable from the start. */
function middle(net: Network): PlanPoint[] {
  const cut = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b)
    const at = (f: number) => sorted[Math.round((sorted.length - 1) * f)] ?? 0
    return [at(0.08), at(0.92)]
  }
  const [x0, x1] = cut(net.nodes.map((n) => n.at.x))
  const [z0, z1] = cut(net.nodes.map((n) => n.at.z))
  return net.nodes.length > 0 ? [{ x: x0, z: z0 }, { x: x1, z: z1 }] : []
}

type PlanState = ViariaState["plano"]
const LAYERS: readonly PlanLayer[] = ["reports", "works", "signs"]
/** What the bar over the map covers, on the desk and in the small window of the game. */
const ROOM = ({ height }: Size) => (height <= 420 ? { left: 20, right: 60, top: 56, bottom: 20 } : { left: 40, right: 70, top: 84, bottom: 60 })

/**
 * The plan: the whole network as a printed map, and beside it the file of whatever is chosen on it: a segment, a
 * roundabout or junction, or a trip that is only being tried out.
 */
export function PlanoView({ desk, state, onChange, onGoto, say }: { desk: ViariaDesk; state: PlanState; onChange: (next: PlanState) => void; onGoto: Goto; say: (message: string) => void }) {
  const t = useTranslations("boletin.viaria.plano")
  const { net } = desk
  const names = useNames(net)
  const [closing, setClosing] = React.useState<{ segmentId: string; mode: "close" | "open" } | null>(null)

  // Without a choice the file opens on what matters most: a road nobody can take, else the first one.
  const first = React.useMemo(() => net.causes[0]?.segmentId ?? net.segments[0]?.id ?? null, [net])
  const known = (p: PlanPick) => (p.kind === "segment" ? net.segments : net.nodes).some((x) => x.id === p.id)
  const pick: PlanPick | null = state.pick && known(state.pick) ? state.pick : first ? { kind: "segment", id: first } : null
  const choose = (next: PlanPick) => onChange({ ...state, pick: next, trip: null })

  const trip = state.trip
  const plans = React.useMemo(() => {
    if (!trip?.from || !trip.to) return null
    return { now: planTrip(net, trip.from, trip.to), free: planTrip(withoutCauses(net), trip.from, trip.to) }
  }, [net, trip])
  const lineOf = (plan: ReturnType<typeof planTrip> | undefined) => (plan?.state === "ready" ? tripLine(net, plan.trip) : undefined)
  const route = lineOf(plans?.now)
  const free = lineOf(plans?.free)
  const shorter = plans?.free.state === "ready" && (plans.now.state !== "ready" || plans.free.trip.distance < plans.now.trip.distance)

  const reports = net.issues.filter((i) => i.state !== "resolved")
  const works = net.works.filter((w) => isOpenWork(w.state))
  const signs = signItems(net)
  const counts: Record<PlanLayer, number> = { reports: reports.length, works: works.length, signs: signs.length }
  const spot = (segmentId: string, percent: number): PlanPoint | null => {
    const s = net.segments.find((x) => x.id === segmentId)
    return s ? placeOn(s, percent) : null
  }
  const pin = (id: string, at: PlanPoint | null, text: string, tone: MapPin["tone"], label: string): MapPin[] => (at ? [{ id, at, text, tone, label }] : [])
  const pins: MapPin[] = [
    ...(state.layers.signs ? signs.flatMap((s) => (s.asset ? pin(s.key, spot(s.asset.segmentId, s.asset.at), t("pinSign"), needsCare(s.asset) ? "bad" : "good", s.sign?.name ?? t("sign")) : [])) : []),
    ...(state.layers.works ? works.flatMap((w) => pin(workKey(w.id), spot(w.segmentId, 45), w.id.slice(-3), "work", w.title)) : []),
    ...(state.layers.reports ? reports.flatMap((i) => pin(issueKey(i.id), spot(i.segmentId, 72), i.id.slice(-3), "bad", i.title)) : []),
  ]
  const openPin = (key: string) => {
    const work = key.startsWith("work:") ? net.works.find((w) => workKey(w.id) === key) : undefined
    // A work that repairs a report is filed under it.
    if (work?.issueId) onGoto({ tab: "conservacion", key: issueKey(work.issueId) })
    else if (key.startsWith("issue:") || work) onGoto({ tab: "conservacion", key })
    else onGoto({ tab: "senales", key })
  }

  const chosen = pick?.kind === "segment" ? net.segments.find((s) => s.id === pick.id) : undefined
  const node = pick?.kind === "node" ? net.nodes.find((n) => n.id === pick.id) : undefined
  const around = (p: PlanPoint, reach: number) => [{ x: p.x - reach, z: p.z - reach * 0.6 }, { x: p.x + reach, z: p.z + reach * 0.6 }]
  const focus = trip ? (free ?? route ?? middle(net)) : node ? around(node.at, 900) : middle(net)

  return (
    <div className="vi-plano">
      <section className="vi-map" aria-label={t("map")}>
        <ViariaMap
          key={trip ? "trip" : (node?.id ?? "network")}
          net={net}
          focus={focus && focus.length > 0 ? focus : undefined}
          insets={ROOM}
          segmentId={trip ? null : chosen?.id}
          nodeId={trip ? null : node?.id}
          route={trip ? route : undefined}
          alternative={trip && shorter ? free : undefined}
          pins={trip ? [] : pins}
          onSegment={(id) => choose({ kind: "segment", id })}
          onNode={(id) => choose({ kind: "node", id })}
          onPin={openPin}
        />
        <div className="vi-tools">
          <FindOnPlan net={net} names={names} onPick={choose} />
          <div className="vi-layers" role="group" aria-label={t("layers")}>
            {LAYERS.map((id) => (
              <button key={id} type="button" data-layer={id} aria-pressed={state.layers[id]} onClick={() => onChange({ ...state, layers: { ...state.layers, [id]: !state.layers[id] } })}>
                <i aria-hidden />
                {t(`layer.${id}`)}
                <span>{counts[id]}</span>
              </button>
            ))}
            <button type="button" aria-pressed={trip !== null} onClick={() => onChange({ ...state, trip: trip ? null : { from: node?.id ?? chosen?.from ?? null, to: null } })}>
              {t("tryTrip")}
            </button>
          </div>
        </div>
        <ul className="vi-legend" aria-label={t("legend.label")}>
          {(["w", "n", "r", "shut", "work"] as const).map((k) => (
            <li key={k}>
              <i data-line={k} aria-hidden />
              {t(`legend.${k}`)}
            </li>
          ))}
        </ul>
      </section>
      <aside className="det" aria-label={t("file")}>
        {trip ? (
          <TripFile net={net} names={names} trip={trip} plans={plans} onChange={(next) => onChange({ ...state, trip: next })} onClose={() => onChange({ ...state, trip: null })} />
        ) : chosen ? (
          <SegmentFile desk={desk} names={names} segment={chosen} onNode={(id) => choose({ kind: "node", id })} onClosure={(mode) => setClosing({ segmentId: chosen.id, mode })} onGoto={onGoto} />
        ) : node ? (
          <NodeFile
            key={node.id}
            desk={desk}
            names={names}
            node={node}
            onSegment={(id) => choose({ kind: "segment", id })}
            onClose={(segmentId) => setClosing({ segmentId, mode: "close" })}
            onTrip={(role) => onChange({ ...state, trip: role === "from" ? { from: node.id, to: null } : { from: null, to: node.id } })}
            onGoto={onGoto}
          />
        ) : (
          <p className="vi-hint">
            <Icon name="info" />
            {t("nothing")}
          </p>
        )}
      </aside>
      {closing ? (
        <CloseDialog
          desk={desk}
          names={names}
          segmentId={closing.segmentId}
          mode={closing.mode}
          onClose={() => setClosing(null)}
          onDone={() => {
            say(closing.mode === "close" ? t("closedDone") : t("openedDone"))
            setClosing(null)
          }}
        />
      ) : null}
    </div>
  )
}
