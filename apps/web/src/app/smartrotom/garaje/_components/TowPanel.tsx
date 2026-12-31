"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import type { ServiceAction, ServiceFrame } from "@/services/mcef/mcefApi"
import { Vehicle } from "@/components/smartrotom/vial"
import { useDistance } from "../_hooks/useDistance"
import { clock, jobActions, splitBay, type ServiceJob } from "../_utils/service"
import { GjButton } from "./ui"

const TRUCK = "Ivecko Dailix 72"

/** A bay id as the player reads it: «Puerto · A». */
function placeOf(id: string): string {
  const { name, bay } = splitBay(id)
  return bay ? `${name} · ${bay}` : name
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="gj-line">
      <span>{label}</span>
      <b>{children}</b>
    </p>
  )
}

/** Calling the truck, or following the one already called. The server says which of the two this vehicle is in. */
export function TowPanel({ frame, blocked, onSend }: { frame: ServiceFrame; blocked: boolean; onSend: (action: ServiceAction, value?: string) => void }) {
  return frame.job ? <TowJob job={frame.job} blocked={blocked} onSend={onSend} /> : <TowRequest frame={frame} blocked={blocked} onSend={onSend} />
}

function TowRequest({ frame, blocked, onSend }: { frame: ServiceFrame; blocked: boolean; onSend: (action: ServiceAction, value?: string) => void }) {
  const t = useTranslations("garaje.tow")
  const locale = useLocale()
  const id = React.useId()
  const [ride, setRide] = React.useState(true)
  const state = frame.vehicles.find((v) => v.ref === frame.ref)?.state
  // One reason at a time, the first that would still be there after solving the others.
  const why = frame.busy ? t("why.busy") : state !== "WORLD" ? t("why.street") : !frame.canHelp ? t("why.access") : !frame.close ? t("why.far") : null
  const off = blocked || why !== null
  const { receipt } = frame

  return (
    <>
      <div className="gj-panel-body">
        <div className="gj-truck">
          <Vehicle model={TRUCK} view="side" />
        </div>
        <fieldset className="gj-choice">
          <legend>{t("meanwhile")}</legend>
          {[true, false].map((option) => (
            <label key={String(option)}>
              <input type="radio" name={id} checked={ride === option} onChange={() => setRide(option)} />
              <span>
                <b>{option ? t("ride") : t("stay")}</b>
                <small>{option ? t("rideHint") : t("stayHint")}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <h3>{t("before")}</h3>
        <ul className="gj-needs">
          <li>{t("needClose")}</li>
          <li>{t("needEmpty")}</li>
          <li>{t("needLoose")}</li>
        </ul>
        {receipt ? (
          <div className="gj-receipt">
            <Line label={t("last")}>{receipt.ok ? t("lastOk") : t("lastClosed")}</Line>
            <p>
              {[new Date(receipt.time).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }), receipt.tow && receipt.destination ? placeOf(receipt.destination) : null, receipt.message].filter(Boolean).join(" · ")}
            </p>
          </div>
        ) : null}
      </div>
      <div className="gj-foot">
        <GjButton wide disabled={off || frame.towWait > 0} onClick={() => onSend("tow", ride ? "viajar" : "quedarme")}>
          {t("ask")}
        </GjButton>
        <GjButton wide tone="outline" disabled={off || frame.unstickWait > 0} onClick={() => onSend("unstick")}>
          {frame.unstickWait > 0 ? t("unstickWait", { time: clock(frame.unstickWait) }) : t("unstick")}
        </GjButton>
        {why ? <p>{why}</p> : frame.towWait > 0 ? <p>{t("wait", { time: clock(frame.towWait) })}</p> : null}
      </div>
    </>
  )
}

function TowJob({ job, blocked, onSend }: { job: ServiceJob; blocked: boolean; onSend: (action: ServiceAction, value?: string) => void }) {
  const t = useTranslations("garaje.tow")
  const distance = useDistance()
  const actions = jobActions(job)
  const legacy = job.tow && !job.stage && !job.physical && !job.alternative
  const hint = job.reason || (
    job.stage === "aviso" && job.waitSeconds ? t("hint.wait", { time: clock(job.waitSeconds) })
    : job.stage === "aviso" ? t("hint.backup")
    : legacy && job.phase === "dispatch" ? t("hint.legacyWait")
    : legacy && job.phase === "offer" ? t("hint.legacyOffer")
    : null)
  const detail = hint || (job.phase === "quote"
      ? t("hint.quote")
      : job.phase === "boarding"
        ? t("hint.boarding")
        : job.phase === "offer" || job.assisted || job.alternative
          ? t("hint.assisted")
          : job.phase === "paused" || job.phase === "review"
            ? t(`hint.${job.phase}`)
            : t("hint.default"))
  const label = (action: ServiceAction) => {
    if (action === "accept" && job.stage === "aviso") return t("do.backup")
    if (action === "accept" && legacy) return t("do.next")
    if (action === "accept") return job.alternative && job.alternative !== job.destination ? t("do.acceptOther", { site: placeOf(job.alternative) }) : t("do.accept")
    if (action === "confirm" || action === "board" || action === "stay" || action === "retry" || action === "cancel") return t(`do.${action}`)
    return ""
  }

  return (
    <>
      <div className="gj-panel-body">
        <div className="gj-truck gj-truck-job">
          <Vehicle model={TRUCK} />
        </div>
        <p className="gj-lead">{detail}</p>
        <Line label={t("number")}>{job.number}</Line>
        <Line label={t("kind")}>{job.tow ? t("kindTow") : t("kindUnstick")}</Line>
        <Line label={t("destination")}>{job.tow && job.destination ? placeOf(job.destination) : t("onSite")}</Line>
        {job.tow ? <Line label={t("you")}>{job.travel ? t("youRide") : t("youStay")}</Line> : null}
        {job.remaining !== undefined ? <Line label={t("left")}>{distance(job.remaining)}</Line> : null}
        {job.loaded || job.stopped ? <Line label={t("truck")}>{[job.stopped ? t("stopped") : null, job.loaded ? t("loaded") : null].filter(Boolean).join(" · ")}</Line> : null}
      </div>
      {actions.length > 0 ? (
        <div className="gj-foot">
          {actions.map((action, i) => (
            <GjButton key={action} wide tone={action === "cancel" ? "danger" : i === 0 ? "accent" : "outline"} disabled={blocked} onClick={() => onSend(action, action === "accept" ? job.alternative : undefined)}>
              {label(action)}
            </GjButton>
          ))}
        </div>
      ) : null}
    </>
  )
}
