"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { Dispatch } from "@/app/smartrotom/trabajos/_hooks/useDispatch"
import type { WorkRoute } from "@/app/smartrotom/trabajos/_utils/route"
import { RoadMap, Vehicle, type MapPin, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { Button, Icon, type IconName } from "../boletin"
import { useWords } from "./useWords"

export type StateTone = "ok" | "ojo" | "mal" | "no" | "azul"

/** A state: its icon in its colour and the words. Never a label with a background. */
export function State({ tone, icon, children }: { tone: StateTone; icon: IconName; children: React.ReactNode }) {
  return (
    <span className="em-est" data-k={tone}>
      <Icon name={icon} />
      {children}
    </span>
  )
}

/** Something the reader has to know before the rest of the page. */
export function Warning({ tone = "ojo", children }: { tone?: "ok" | "ojo"; children: React.ReactNode }) {
  return (
    <div className="em-avi" data-k={tone} role="status">
      <Icon name={tone === "ok" ? "check" : "warn"} />
      <span className="gb-grow">{children}</span>
    </div>
  )
}

/** What the server answered to the last action, in its own words, or that nothing came back. */
export function Said({ dispatch, good }: { dispatch: Dispatch; good?: boolean }) {
  const t = useTranslations("boletin.sede.empleo")
  if (dispatch.status === "lost") {
    return (
      <div className="em-avi" data-k="ojo" role="status">
        <Icon name="warn" />
        <span className="gb-grow">{t("lost")}</span>
        <Button size="sm" onClick={dispatch.refresh}>
          {t("check")}
        </Button>
      </div>
    )
  }
  return dispatch.message ? <Warning tone={good ? "ok" : "ojo"}>{dispatch.message}</Warning> : null
}

/** A tab whose service is not there: outside the game, or in a server that does not have it. */
export function Closed({ title, body }: { title: string; body: string }) {
  return (
    <div className="page scroll">
      <div className="empty">
        <h2 className="h3">{title}</h2>
        <p className="mut">{body}</p>
      </div>
    </div>
  )
}

/** A vehicle from the side, standing on the line of its box and no larger than it. */
export function SideView({ model, width, height }: { model: string; width: number; height: number }) {
  return (
    <span className="ve">
      <Vehicle model={model} view="side" scale={(w, h) => Math.min(width / w, height / h)} />
    </span>
  )
}

const ROOM = ({ height }: { height: number }) => (height < 170 ? { top: 46, right: 70, bottom: 22, left: 70 } : { top: 52, right: 90, bottom: 40, left: 90 })

/** Where a job goes, on the map of the whole network. It is for looking: it cannot be dragged. */
export function WorkMap({ plan, route, goal, stops = [] }: { plan: Plan | null; route?: WorkRoute | null; goal?: (PlanPoint & { name: string }) | null; stops?: readonly (PlanPoint & { name: string })[] }) {
  const t = useTranslations("boletin.sede.empleo.map")
  const { distance } = useWords()
  const focus = React.useMemo(() => [...(route?.points ?? []), ...stops, ...(goal ? [goal] : [])], [route, stops, goal])
  if (!plan || focus.length === 0) return null
  const pins: MapPin[] = stops.map((s, i) => ({ id: `${i}`, at: s, text: `${i + 1}`, tone: "neutral", label: s.name }))
  return (
    <div className="em-mapa">
      <RoadMap
        plan={plan}
        skin="boletin"
        focus={focus}
        insets={ROOM}
        route={route?.points}
        goal={goal ? { at: goal, name: goal.name } : null}
        pins={pins}
        controls={false}
        labels={{ map: t("label"), player: t("player"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), centre: t("centre") }}
        formatDistance={distance}
      />
    </div>
  )
}
