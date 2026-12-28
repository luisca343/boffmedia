"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadShield } from "@/components/smartrotom/vial"
import { Button, Icon, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Cause, Segment } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { canLift, issueKey, workKey } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { closureImpact } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import type { Goto } from "../state"
import { Inspection, StatusTag, type Names } from "../ui"
import { useImpactText } from "./useImpactText"

/** One stretch of road: whose it is, why it is shut if it is, and what shutting it costs everybody else. */
export function SegmentFile({ desk, names, segment, onNode, onClosure, onGoto }: { desk: ViariaDesk; names: Names; segment: Segment; onNode: (id: string) => void; onClosure: (mode: "close" | "open") => void; onGoto: Goto }) {
  const t = useTranslations("boletin.viaria.plano")
  const tc = useTranslations("boletin.viaria.cause")
  const tk = useTranslations("boletin.viaria.category")
  const to = useTranslations("boletin.viaria.owner")
  const { net } = desk
  const road = net.roads.find((r) => r.id === segment.roadId)
  const causes = net.causes.filter((c) => c.segmentId === segment.id)
  const status = segmentStatus(net, segment.id)
  const impact = React.useMemo(() => closureImpact(net, segment.id), [net, segment.id])
  const impactText = useImpactText(names)
  const own = causes.filter((c) => canLift(net, c))
  const shut = causes.length > 0
  const metres = (value: number | null) => (value === null ? t("noWay") : names.metres(value))

  const source = (c: Cause) => {
    const work = c.kind === "work" ? net.works.find((w) => w.id === c.sourceId) : undefined
    const issue = c.kind === "cut" || c.kind === "issue" ? net.issues.find((i) => i.id === c.sourceId) : undefined
    if (work) return { title: work.title, key: work.issueId ? issueKey(work.issueId) : workKey(work.id) }
    return issue ? { title: issue.title, key: issueKey(issue.id) } : null
  }
  const others = net.issues.filter((i) => i.segmentId === segment.id && i.state !== "resolved" && !causes.some((c) => c.sourceId === i.id))

  return (
    <>
      <div className="bd scroll">
        <div className="hstack">
          {road ? <RoadShield code={road.code} className="vi-plate" /> : null}
          <StatusTag status={status} />
        </div>
        <h2 className="h2 vi-title">
          <button type="button" onClick={() => onNode(segment.from)}>{names.node(segment.from, road?.code)}</button>
          {" – "}
          <button type="button" onClick={() => onNode(segment.to)}>{names.node(segment.to, road?.code)}</button>
        </h2>
        <p className="mut">{road ? t("ofRoad", { road: road.code, category: tk(road.category) }) : t("noRoad")}</p>
        <dl className="facts vi-facts">
          <div>
            <dt className="kick">{t("length")}</dt>
            <dd className="v">{names.metres(segment.length)}</dd>
          </div>
          <div>
            <dt className="kick">{t("limit")}</dt>
            <dd className="v">{road?.requestedSpeed == null ? t("noLimit") : t("speed", { value: road.requestedSpeed })}</dd>
          </div>
          <div>
            <dt className="kick">{t("owner")}</dt>
            <dd className="v">{road ? to(road.owner) : "—"}</dd>
          </div>
        </dl>

        {shut || others.length > 0 ? (
          <section className="sec">
            <h3 className="kick">{shut ? t("whyShut") : t("reported")}</h3>
            {causes.map((c) => {
              const from = source(c)
              return (
                <div key={c.id} className="vi-cause">
                  <div className="gb-grow">
                    <div className="gb-b">{from?.title ?? tc(c.kind)}</div>
                    <div className="mut">{[from ? tc(c.kind) : c.reason, c.direction === "both" ? "" : t("oneWay", { place: names.node(c.direction === "ab" ? segment.to : segment.from) })].filter(Boolean).join(" · ")}</div>
                  </div>
                  {from ? <Button size="sm" onClick={() => onGoto({ tab: "conservacion", key: from.key })}>{t("seeReport")}</Button> : null}
                </div>
              )
            })}
            {others.map((i) => (
              <div key={i.id} className="vi-cause">
                <div className="gb-grow gb-b">{i.title}</div>
                <Button size="sm" onClick={() => onGoto({ tab: "conservacion", key: issueKey(i.id) })}>{t("seeReport")}</Button>
              </div>
            ))}
          </section>
        ) : null}

        <section className="sec">
          <h3 className="kick">{shut ? t("costsShut") : t("ifClosed")}</h3>
          <div className="vi-impact">
            <div>
              <span>{shut ? t("open") : t("now")}</span>
              <b>{shut ? names.metres(segment.length) : metres(impact.now)}</b>
            </div>
            <Icon name="arrow" />
            <div>
              <span>{shut ? t("today") : t("withClosure")}</span>
              <b className={impact.shut === null ? "t-bad" : undefined}>{metres(impact.shut)}</b>
            </div>
          </div>
          <p className="vi-note">{impactText(impact, segment.length)}</p>
        </section>

        <Inspection desk={desk} names={names} scope={{ kind: "segment", segmentId: segment.id }} onGoto={onGoto} />
      </div>
      <div className="bar">
        {shut && own.length === 0 ? null : own.length > 0 ? (
          <Button tone="pri" disabled={!desk.canClose || desk.busy || desk.locked !== null} onClick={() => onClosure("open")}>{t("reopen")}</Button>
        ) : (
          <Button tone="dan" disabled={!desk.canClose || desk.busy || desk.locked !== null} onClick={() => onClosure("close")}>{t("close")}</Button>
        )}
        <Button disabled={desk.busy || desk.locked !== null} onClick={() => onGoto({ tab: "new-report", segmentId: segment.id })}>{t("newReport")}</Button>
        {desk.locked ? <Why>{desk.locked}</Why> : !desk.canClose ? <Why>{t("cannotClose")}</Why> : shut && own.length === 0 ? <span className="x2"><Why icon="info">{t("reopenElsewhere")}</Why></span> : null}
      </div>
    </>
  )
}
