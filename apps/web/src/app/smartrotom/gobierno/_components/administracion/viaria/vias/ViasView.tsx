"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadShield } from "@/components/smartrotom/vial"
import { BackButton, Button, DetailPane, Empty, Split, Tag, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Road } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { roadLine, type RoadLine } from "@/app/smartrotom/gobierno/_utils/viaria/line"
import { byCode, codesAt, nodeName } from "@/app/smartrotom/gobierno/_utils/viaria/names"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import type { Goto, ViariaState } from "../state"
import { Inspection, useNames, ViariaMap } from "../ui"
import { RoadDialog } from "./RoadDialog"

type RoadsState = ViariaState["vias"]
const MINI = { left: 40, right: 70, top: 40, bottom: 40 }

/** The roads of the network by code, and the chosen one from end to end: its map, and its line with every stop. */
export function ViasView({ desk, state, onChange, onGoto, say }: { desk: ViariaDesk; state: RoadsState; onChange: (next: RoadsState) => void; onGoto: Goto; say: (message: string) => void }) {
  const t = useTranslations("boletin.viaria.vias")
  const tk = useTranslations("boletin.viaria.category")
  const to = useTranslations("boletin.viaria.owner")
  const { net } = desk
  const names = useNames(net)
  const [editing, setEditing] = React.useState<Road | "new" | null>(null)

  const roads = React.useMemo(
    () =>
      [...net.roads]
        .sort((a, b) => byCode(a.code, b.code))
        .map((road) => {
          const own = net.segments.filter((s) => s.roadId === road.id)
          return { road, count: own.length, length: own.reduce((sum, s) => sum + s.length, 0), shut: own.filter((s) => net.causes.some((c) => c.segmentId === s.id)).length, line: roadLine(net, road.id) }
        }),
    [net],
  )
  /** A road without a name of its own is told by where it goes. */
  const title = (road: Road, line: RoadLine) => {
    if (road.name.trim()) return road.name
    const ends = [line.stops[0], line.stops[line.stops.length - 1]].map((s) => (s ? names.end(s.nodeId, road.code) : ""))
    return ends[0] && ends[0] !== ends[1] ? t("fromTo", { from: ends[0], to: ends[1] }) : ends[0] || road.code
  }
  const chosen = roads.find((r) => r.road.id === state.roadId) ?? roads[0]
  const total = net.segments.filter((s) => s.roadId).reduce((sum, s) => sum + s.length, 0)
  const locked = desk.locked !== null || desk.busy

  return (
    <>
      <Split
        open={state.open}
        listLabel={t("list")}
        header={
          <div className="hstack">
            <p className="sub gb-grow">{t("summary", { count: roads.length, distance: names.kilometres(total) })}</p>
            <Button size="sm" icon="plus" disabled={locked} onClick={() => setEditing("new")}>{t("add")}</Button>
          </div>
        }
        list={roads.map(({ road, count, length, shut, line }) => (
          <button key={road.id} type="button" className="row vi-row" aria-current={road.id === chosen?.road.id || undefined} onClick={() => onChange({ roadId: road.id, open: true })}>
            <RoadShield code={road.code} className="vi-plate" />
            <span>
              <span className="t">{title(road, line)}</span>
              <span className="s">{t("stretches", { count })}</span>
            </span>
            <span className="r">
              <span className="w">{names.metres(length)}</span>
              {shut > 0 ? <Tag tone="bad">{t("shut", { count: shut })}</Tag> : null}
            </span>
          </button>
        ))}
        detail={
          chosen ? (
            <DetailPane
              bar={
                <>
                  <Button tone="pri" disabled={locked} onClick={() => setEditing(chosen.road)}>{t("edit")}</Button>
                  {chosen.line.stops[0]?.next ? <Button onClick={() => onGoto({ tab: "plano", pick: { kind: "segment", id: chosen.line.stops[0].next as string } })}>{t("onPlan")}</Button> : null}
                  {desk.locked ? (
                    <Why>{desk.locked}</Why>
                  ) : (
                    <span className="x2">
                      <Why icon="info">{t("limitNote")}</Why>
                    </span>
                  )}
                </>
              }
            >
              <BackButton onClick={() => onChange({ ...state, open: false })} label={t("back")} />
              <div className="vi-road-top">
                <div>
                  <div className="hstack">
                    <RoadShield code={chosen.road.code} className="vi-plate" />
                    <span className="kick">{tk(chosen.road.category)}</span>
                  </div>
                  <h2 className="h2 vi-title">{title(chosen.road, chosen.line)}</h2>
                </div>
                <dl className="facts vi-facts">
                  <div>
                    <dt className="kick">{t("length")}</dt>
                    <dd className="v">{names.metres(chosen.line.apart > 0 ? chosen.length : chosen.line.length)}</dd>
                  </div>
                  <div>
                    <dt className="kick">{t("limit")}</dt>
                    <dd className="v">{chosen.road.requestedSpeed == null ? t("noLimit") : t("speed", { value: chosen.road.requestedSpeed })}</dd>
                  </div>
                  <div>
                    <dt className="kick">{t("owner")}</dt>
                    <dd className="v">{to(chosen.road.owner)}</dd>
                  </div>
                </dl>
              </div>
              {chosen.count > 0 ? (
                <>
                  <div className="vi-mini vi-mini-wide">
                    <ViariaMap key={chosen.road.id} net={net} road={chosen.road.code} insets={MINI} focus={net.segments.filter((s) => s.roadId === chosen.road.id).flatMap((s) => s.samples)} onSegment={(id) => onGoto({ tab: "plano", pick: { kind: "segment", id } })} />
                  </div>
                  <RoadStrip desk={desk} road={chosen.road} line={chosen.line} onGoto={onGoto} />
                  {chosen.line.apart > 0 ? <p className="vi-note">{t("apart", { count: chosen.line.apart })}</p> : null}
                  <Inspection desk={desk} names={names} scope={{ kind: "road", roadId: chosen.road.id }} onGoto={onGoto} />
                </>
              ) : (
                <p className="vi-note">{t("nowhere")}</p>
              )}
            </DetailPane>
          ) : (
            <main className="det">
              <Empty title={t("noneTitle")} body={t("noneBody")} />
            </main>
          )
        }
      />
      {editing ? (
        <RoadDialog
          desk={desk}
          road={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            say(t("saved"))
            setEditing(null)
          }}
        />
      ) : null}
    </>
  )
}

/** The road drawn straight: every town and junction with its kilometre and the roads that cross there. */
function RoadStrip({ desk: { net }, road, line, onGoto }: { desk: ViariaDesk; road: Road; line: RoadLine; onGoto: Goto }) {
  const t = useTranslations("boletin.viaria.vias")
  const names = useNames(net)
  return (
    <ol className="vi-strip" aria-label={t("strip", { road: road.code })}>
      {line.stops.map((stop) => {
        const node = net.nodes.find((n) => n.id === stop.nodeId)
        const name = node ? nodeName(net, node) : null
        const status = stop.next ? segmentStatus(net, stop.next) : null
        return (
          <li key={stop.nodeId} data-kind={name?.kind} data-next={stop.next && !net.segments.find((s) => s.id === stop.next)?.roadId ? "street" : status === "cut" || status === "closed" || status === "paused" ? "shut" : undefined}>
            <span className="mono">{names.metres(stop.at)}</span>
            <i aria-hidden />
            <button type="button" onClick={() => onGoto({ tab: "plano", pick: { kind: "node", id: stop.nodeId } })}>
              {name?.kind === "place" ? name.name : name?.kind === "roundabout" ? t("roundabout") : t("crossing")}
            </button>
            <span className="vi-plates">
              {codesAt(net, stop.nodeId)
                .filter((c) => c !== road.code)
                .map((c) => (
                  <RoadShield key={c} code={c} />
                ))}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
