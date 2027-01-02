"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { probeRoadCapabilities } from "@/services/mcef/mcefApi"
import { usePhoneOpen } from "@/app/smartrotom/garaje/_hooks/usePhoneOpen"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import { mcefQuery, type QueryResult } from "@/services/mcef/mcefHelper"
import { options, read, type Frame, type Section } from "./model"
import "./movilidad.css"

// Opt in only for the land-only Teras pilot on the development server.
const landPilot = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_WINGULL_LAND_PILOT === "1"
const sections: Section[] = landPilot ? ["parcel"] : ["parcel","freight","private","bus"]
const fields = ["recipient","origin","target","module","amounts","minutes"]

export function Movilidad({ app }: { app: "trabajos" | "alquileres" }) {
  const t = useTranslations("movilidad")
  const [section, setSection] = useState<Section>(app === "trabajos" ? "parcel" : "rent")
  const [frame, setFrame] = useState<Frame>({})
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState("")
  const [last, setLast] = useState("")
  const [reason, setReason] = useState("")
  const [open, setOpen] = useState(true)
  const serial = useRef(0)
  const locked = useRef(false)

  async function send(cmd: string) {
    if (locked.current) return
    locked.current = true
    const n = ++serial.current
    setBusy(true)
    setError("")
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const caps = await probeRoadCapabilities()
      if (serial.current !== n) return
      if (typeof caps === "string" || !caps.dispatch) { setError("offline"); return }
      const timeout = new Promise<QueryResult<Frame>>(resolve => {
        timer = setTimeout(() => resolve({status:408}), 8000)
      })
      const {data,status,error} = await Promise.race([mcefQuery<Frame>("ROAD_DISPATCH",{action:cmd}),timeout])
      if (serial.current !== n) return
      if (!data || typeof data !== "object" || Array.isArray(data) || !Object.keys(data).length) {
        setError(status === 408 || error !== "unsupported" ? "lost" : "offline")
        setFrame({})
        return
      }
      setFrame(data)
      setLast(cmd)
      setReason("")
    } finally {
      clearTimeout(timer)
      if (serial.current === n) { locked.current = false; setBusy(false) }
    }
  }
  useEffect(() => {
    setFrame({})
    setLast("")
    void send(read[section])
    return () => { serial.current++; locked.current = false }
  }, [section])

  const {job,offer,contract,now} = frame
  const price = offer?.price ?? contract?.price
  const actions = options(section,frame,landPilot)
  const needsReason = (cmd:string) => /^private:(dispute|pay|refund):/.test(cmd)
  const state = job?.step ?? contract?.state ?? frame.state
  const detail = (section === "private" || section === "bus") && frame.id && !last.includes(":preview:")
  const reload = detail ? section + ":view:" + frame.id : read[section]
  usePhoneOpen(true, () => {
    setOpen(true)
    void send(reload)
  }, () => {
    serial.current++
    locked.current = false
    setOpen(false)
  })
  // Only refresh reads. Sending a quote, a signature or an assignment twice is never safe.
  usePollWhileVisible(() => void send(reload), 5000,
    open && !error && Boolean(last) && (section === "bus" || section === "rent" || Boolean(job?.pending)))
  const left = offer?.expires ?? (contract?.state === "CLAIM" ? contract.claimUntil : contract?.until)
  return <main className="mv" data-app={app}>
    <header>
      <h1>{t(app)}</h1>
      <button disabled={busy} onClick={() => void send(reload)}>{t("refresh")}</button>
    </header>
    <div className="mv-body">
      {app === "trabajos" && <nav aria-label={t(app)}>{sections.map(s =>
        <button key={s} disabled={busy} aria-pressed={section === s} onClick={() => setSection(s)}>{t(s)}</button>)}</nav>}
      <section aria-busy={busy}>
        <h2>{t(section)}</h2>
        <p>{t(section+"Hint")}</p>
        <div role="status">{busy ? t("loading") : error ? t(error) : frame.message}</div>
        {!error && <>
          {state && <strong>{t.has(state) ? t(state) : state}</strong>}
          {job && <>
            <h3>{job.parcel} · {job.origin} → {job.destination}</h3>
            <p>{job.metres} m · {job.minutes} min · {job.gross} ₽</p>
            <p>{Array.isArray(frame.origin) && frame.origin.join(", ")} → {frame.destination?.join(", ")}</p>
            <p>{job.pending ? t("pending") : job.last}</p>
          </>}
          {last === "history" && !frame.history?.length && <p>{t("empty")}</p>}
          {frame.history?.map(j => <p key={j.id}>{j.origin} → {j.destination} · {j.gross} ₽ · {j.last}</p>)}
          {frame.model && <>
            <h3>{frame.model} · {frame.origin} → {frame.target}</h3>
            <p>{frame.metres} m · {frame.minutes} min · {frame.gross} ₽ · {frame.coords?.join(", ")}</p>
          </>}
          {[...frame.lines ?? [], ...frame.lots ?? [], ...frame.details ?? []].map((line,i) => <p key={i}>{line}</p>)}
          {last === "private:form" && frame.actions && <form onSubmit={event => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            void send("private:preview:"+fields.map(k => String(data.get(k)).trim()).join(" ")+(data.has("locker")?" taquilla":" manual"))
          }}>
            {fields.map((key,i) => <label key={key}>{t(key)}
              <input name={key} required maxLength={54} pattern={"[^\\s:]+"} defaultValue={["","","","transporygoncargo","","60"][i]} />
            </label>)}
            <label><input type="checkbox" name="locker" /> {t("locker")}</label>
            <button disabled={busy}>{t("preview")}</button>
          </form>}
          {price && <>
            <h3>{price.model} · {offer?.bay ?? contract?.location} · {price.fuel/1000} L</h3>
            <p>{t("price",{fee:price.fee,deposit:price.deposit,extra:price.extension})}</p>
            <p>{t("limit",{max:price.maximum})}</p>
            {Object.entries(offer?.capacity ?? {}).map(([key,v]) => <p key={key}>{key} · {v}</p>)}
            {left != null && now != null && left > 0 && <p>{t("remaining",{seconds:Math.max(0,left-now)})}</p>}
            {frame.balance != null && <p>{t("balance")} · {frame.balance} ₽</p>}
          </>}
          {actions.some(a => needsReason(a.cmd)) && <label>{t("reason")}<input value={reason} maxLength={100} onChange={e => setReason(e.target.value)} /></label>}
          <div className="mv-actions">
            {detail && <button disabled={busy} onClick={() => void send(read[section])}>{t("home")}</button>}
            {last && actions.map(a => <button key={a.cmd} disabled={busy || (needsReason(a.cmd) && !reason.trim())}
              onClick={() => void send(a.cmd+(needsReason(a.cmd)?":"+reason.trim():""))}>
              {a.literal ? a.label : t(a.label)}{a.amount != null && " · "+a.amount+" ₽"}
            </button>)}
          </div>
          {frame.stations?.length ? <><h3>{t("stations")}</h3>{frame.stations.map(s =>
            <p key={s.id+s.model}>{s.id} · {s.model} · {s.coords.join(", ")}</p>)}</> : null}
          {last && <small>{t("refreshHint")}</small>}
        </>}
      </section>
    </div>
  </main>
}
