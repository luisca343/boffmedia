"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Maneuver, RoadShield } from "@/components/smartrotom/vial"
import { Button, SelectField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { tripLine } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import { toRoadView, type TripPlan } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { travelSeconds } from "@/services/mcef/roads/guide"
import { tripSteps, type TripStep } from "@/services/mcef/roads/trip"
import type { Names } from "../ui"

/** The same steady speed the GPS uses to tell a time. */
const KMH = 90
type Ends = { from: string | null; to: string | null }

/** A trip tried out on paper: today's way beside the one there would be with nothing shut. It changes nothing. */
export function TripFile({ net, names, trip, plans, onChange, onClose }: { net: Network; names: Names; trip: Ends; plans: { now: TripPlan; free: TripPlan } | null; onChange: (next: Ends) => void; onClose: () => void }) {
  const t = useTranslations("boletin.viaria.plano.trip")
  const ts = useTranslations("boletin.viaria.plano.step")
  const places = net.nodes.filter((n) => n.advertised || n.id === trip.from || n.id === trip.to).map((n) => ({ value: n.id, label: names.node(n.id) }))
  const options = [{ value: "", label: t("choose") }, ...places.sort((a, b) => a.label.localeCompare(b.label, "es"))]
  const now = plans?.now.state === "ready" ? plans.now.trip : null
  const free = plans?.free.state === "ready" ? plans.free.trip : null
  const steps = React.useMemo(
    () => (now ? tripSteps(toRoadView(net).view, tripLine(net, now).flatMap((p) => [p.x, p.z]), names.node(now.nodeIds[now.nodeIds.length - 1])) : null),
    [net, names, now],
  )
  const order = (s: TripStep) => (s.kind === "roundabout" ? (s.exit ? ts("exit", { exit: s.exit }) : ts("roundabout")) : ts(s.kind))
  const cost = (metres: number) => names.time(travelSeconds(metres, KMH))
  const worse = free && (!now || free.distance < now.distance)

  return (
    <>
      <div className="bd scroll">
        <p className="kick">{t("kicker")}</p>
        <h2 className="h2 vi-title">{trip.from && trip.to ? t("title", { from: names.node(trip.from), to: names.node(trip.to) }) : t("untitled")}</h2>
        <div className="vi-ends">
          <SelectField label={t("from")} value={trip.from ?? ""} onChange={(v) => onChange({ ...trip, from: v || null })} options={options} />
          <Button aria-label={t("swap")} onClick={() => onChange({ from: trip.to, to: trip.from })}>
            <span aria-hidden>⇄</span>
          </Button>
          <SelectField label={t("to")} value={trip.to ?? ""} onChange={(v) => onChange({ ...trip, to: v || null })} options={options} />
        </div>
        {!plans ? (
          <p className="vi-note">{t("pickBoth")}</p>
        ) : plans.now.state === "sameNode" ? (
          <p className="vi-note">{t("same")}</p>
        ) : !now && !free ? (
          <div className="vi-warn" data-tone="bad">
            <b>{t("never")}</b>
            <p>{t("neverBody")}</p>
          </div>
        ) : (
          <>
            <dl className="vi-compare">
              <div>
                <i aria-hidden />
                <dt>{t("today")}</dt>
                <dd>{now ? names.metres(now.distance) : t("noWay")}</dd>
                {now ? <small>{cost(now.distance)}</small> : null}
              </div>
              <div data-free>
                <i aria-hidden />
                <dt>{t("free")}</dt>
                <dd>{free ? names.metres(free.distance) : t("noWay")}</dd>
                {free ? <small>{worse ? cost(free.distance) : t("alike")}</small> : null}
              </div>
            </dl>
            <ol className="vi-steps">
              {steps?.map((s, i) => (
                <li key={i}>
                  <span className="vi-turn">
                    <Maneuver kind={s.kind} arms={s.arms} />
                  </span>
                  <span className="gb-grow">{order(s)}</span>
                  {s.code ? <RoadShield code={s.code} /> : null}
                  <span className="mono">{s.run > 0 ? names.metres(s.run) : ""}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      <div className="bar">
        <Button tone="pri" onClick={onClose}>{t("end")}</Button>
      </div>
    </>
  )
}
