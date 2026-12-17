"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import type { Trip, TripPlan } from "@/app/smartrotom/gobierno/_utils/viaria/network"

export interface RouteComparisonProps {
  net: Network
  current: TripPlan
  /** The same trip with the selected segment removed. Null when no segment is selected. */
  detour: TripPlan | null
  /** Says what the detour is: the closure being previewed. Never applied from here. */
  detourLabel: string
}

/**
 * The trip between the chosen ends, now and with the segment closed. Each side says its length or that no
 * route exists, in text. The pair measures one trip only; it says nothing about the whole network.
 */
export function RouteComparison({ net, current, detour, detourLabel }: RouteComparisonProps) {
  const t = useTranslations("boletin.viaria.route")
  const cur = current.state === "ready" ? current.trip : null
  const alt = detour?.state === "ready" ? detour.trip : null
  const extra = cur && alt ? alt.distance - cur.distance : null

  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <Card title={t("current")} value={cur ? t("distance", { value: cur.distance }) : t("none")} tone="live">
        {cur ? <Steps net={net} trip={cur} /> : <p className="mut" style={{ margin: 0 }}>{stateText(current.state, t)}</p>}
      </Card>
      {detour && (
        <Card title={detourLabel} value={alt ? (extra === 0 ? t("same") : t("extra", { value: extra ?? 0 })) : t("none")} tone="ok" preview>
          {alt ? (
            <Steps net={net} trip={alt} />
          ) : (
            <p role="alert" className="mut" style={{ margin: 0, color: "var(--bad)" }}>
              {t("isolated")}
            </p>
          )}
        </Card>
      )}
      {detour && alt === null && detour.state === "noRoute" && <p className="mut" style={{ margin: 0 }}>{t("noAlternative")}</p>}
      <p className="mut" style={{ margin: 0, fontSize: 12 }}>
        {t("pairOnly")}
      </p>
    </div>
  )
}

function stateText(state: TripPlan["state"], t: ReturnType<typeof useTranslations>) {
  if (state === "sameNode") return t("sameNode")
  if (state === "unknown") return t("unknown")
  return t("noneHint")
}

function Card({ title, value, tone, preview, children }: { title: string; value: string; tone: "live" | "ok"; preview?: boolean; children: ReactNode }) {
  const t = useTranslations("boletin.viaria.route")
  return (
    <section style={{ borderLeft: `4px solid var(--${tone})`, padding: "10px 14px", background: "var(--g)" }}>
      <p style={{ display: "flex", justifyContent: "space-between", gap: 10, margin: "0 0 6px" }}>
        <strong>{title}</strong>
        <span className="mono">{value}</span>
      </p>
      {preview && <p className="kick" style={{ margin: "0 0 6px" }}>{t("preview")}</p>}
      {children}
    </section>
  )
}

function Steps({ net, trip }: { net: Network; trip: Trip }) {
  const t = useTranslations("boletin.viaria.route")
  const name = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id
  const seg = (id: string) => net.segments.find((s) => s.id === id)
  return (
    <ol aria-label={t("steps")} style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
      {trip.nodeIds.slice(0, 1).map((id) => (
        <li key={`start-${id}`}>{name(id)}</li>
      ))}
      {trip.steps.map((step, i) => {
        const len = seg(trip.segmentIds[i])?.length ?? 0
        const turn = step.maneuver === "roundabout" ? t("roundaboutExit", { exit: step.roundaboutExit ?? 1 }) : t(`turn.${step.maneuver}`)
        return (
          <li key={`${step.nodeId}-${i}`}>
            {turn} · {len} bq → {step.placeName || t("unnamed")}
          </li>
        )
      })}
    </ol>
  )
}
