"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadShield, RoundaboutPlan, type PlanArm } from "@/components/smartrotom/vial"
import { Button, SelectField, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Node } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { signKey } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { byCode, codesAt, roadCode } from "@/app/smartrotom/gobierno/_utils/viaria/names"
import { arrangeArms } from "@/app/smartrotom/gobierno/_utils/viaria/roundabout"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import type { Goto } from "../state"
import { StatusTag, type Names } from "../ui"

/**
 * A town, a crossing or a roundabout and the roads that leave it. A roundabout is drawn with its exits numbered as
 * the GPS counts them from the way in that is chosen: a shut exit is still there, so it still counts.
 */
export function NodeFile({ desk, names, node, onSegment, onClose, onTrip, onGoto }: { desk: ViariaDesk; names: Names; node: Node; onSegment: (id: string) => void; onClose: (segmentId: string) => void; onTrip: (role: "from" | "to") => void; onGoto: Goto }) {
  const t = useTranslations("boletin.viaria.plano.node")
  const { net } = desk
  const ring = net.roundabouts.find((r) => r.nodeId === node.id)
  const [picked, setEntry] = React.useState<string | null>(null)
  // One arrives by the main road, so it is the entry until another is chosen: a shut one brings nobody.
  const usual = React.useMemo(() => {
    const code = (id: string) => roadCode(net, net.segments.find((s) => s.id === id)?.roadId ?? "")
    const open = (ring?.arms ?? []).map((a) => a.segmentId).filter((id) => segmentStatus(net, id) === "open")
    return open.sort((a, b) => byCode(code(a), code(b)))[0] ?? null
  }, [net, ring])
  const arms = ring ? (arrangeArms(net, ring.id, picked ?? usual) ?? []) : []
  const [exit, setExit] = React.useState<string | null>(null)
  const roads = net.segments.filter((s) => s.from === node.id || s.to === node.id)
  const far = (segmentId: string) => {
    const s = net.segments.find((x) => x.id === segmentId)
    return s ? names.node(s.from === node.id ? s.to : s.from, names.code(s)) : ""
  }

  if (arms.length === 0) {
    return (
      <>
        <div className="bd scroll">
          <p className="kick">{node.advertised ? t("place") : t("crossing")}</p>
          <h2 className="h2 vi-title">{names.node(node.id)}</h2>
          <p className="mut">{t("roads", { count: roads.length })}</p>
          <div className="vi-exits">
            {roads.map((s) => (
              <button key={s.id} type="button" onClick={() => onSegment(s.id)}>
                {names.code(s) ? <RoadShield code={names.code(s)} /> : null}
                <span className="gb-grow">{t("towards", { place: far(s.id) })}</span>
                <StatusTag status={segmentStatus(net, s.id)} />
              </button>
            ))}
          </div>
        </div>
        <div className="bar">
          <Button onClick={() => onTrip("from")}>{t("tripFrom")}</Button>
          <Button onClick={() => onTrip("to")}>{t("tripTo")}</Button>
        </div>
      </>
    )
  }

  const way = arms[0]
  const exits = arms.slice(1)
  const chosen = exits.find((a) => a.segmentId === exit) ?? exits.find((a) => a.open && a.status !== "cut") ?? exits[0]
  const plan = arms.map((a): PlanArm => ({
    id: a.segmentId,
    angle: a.bearing,
    text: a.entry ? t("entryMark") : String(a.exit),
    state: a.entry ? "entry" : a.status === "cut" || a.status === "closed" || a.status === "paused" ? "shut" : a === chosen ? "exit" : "open",
  }))
  const signs = net.assets.filter((a) => a.signId !== null && a.state !== "removed" && arms.some((x) => x.segmentId === a.segmentId) && net.signs.some((s) => s.id === a.signId))
  const sign = signs.find((a) => a.segmentId === way.segmentId) ?? signs[0]
  const shut = chosen ? net.causes.some((c) => c.segmentId === chosen.segmentId) : false
  return (
    <>
      <div className="bd scroll">
        <p className="kick">{t("roundabout", { count: arms.length })}</p>
        <h2 className="h2 vi-title">{node.advertised ? names.node(node.id) : codesAt(net, node.id).join(" · ") || names.node(node.id)}</h2>
        <SelectField label={t("entry")} value={way.segmentId} onChange={setEntry} options={arms.map((a) => ({ value: a.segmentId, label: [names.codeOf(a.segmentId), far(a.segmentId)].filter(Boolean).join(" · ") }))} />
        <div className="vi-ring">
          <RoundaboutPlan arms={plan} chosen={chosen?.segmentId ?? null} label={t("drawing", { count: exits.length })} />
        </div>
        <div className="vi-exits">
          {exits.map((a) => (
            <button key={a.segmentId} type="button" aria-current={a === chosen || undefined} onClick={() => setExit(a.segmentId)}>
              <b>{a.exit}</b>
              {names.codeOf(a.segmentId) ? <RoadShield code={names.codeOf(a.segmentId)} /> : null}
              <span className="gb-grow">{far(a.segmentId)}</span>
              <StatusTag status={a.status} />
            </button>
          ))}
        </div>
        <p className="vi-note">{t("counts")}</p>
      </div>
      <div className="bar">
        {chosen && !shut ? (
          <Button tone="dan" disabled={!desk.canClose || desk.busy || desk.locked !== null} onClick={() => onClose(chosen.segmentId)}>{t("closeExit")}</Button>
        ) : null}
        {chosen ? <Button onClick={() => onSegment(chosen.segmentId)}>{t("seeExit")}</Button> : null}
        {sign?.signId ? <Button onClick={() => onGoto({ tab: "senales", key: signKey(sign.signId as string) })}>{t("editSign")}</Button> : null}
        {desk.locked ? <Why>{desk.locked}</Why> : null}
      </div>
    </>
  )
}
