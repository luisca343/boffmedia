import { useEffect, useState } from "react"
import type { BidkeaEdition } from "../_hooks/apiTypes"

/**
 * The four card states of RF-59, plus «closed» (RF-65: the end passed with units left), which
 * draws like an agotada card with «Cerrada el …». Derived on the client from server timestamps;
 * the server judges the window again at payment.
 */
export type EditionState = "mine" | "soldOut" | "closed" | "upcoming" | "onSale"

export function editionState(edition: BidkeaEdition, now: number): EditionState {
  if (edition.mine) return "mine"
  if (edition.taken >= edition.tirada) return "soldOut"
  if (now >= Date.parse(edition.endsAt)) return "closed"
  if (now < Date.parse(edition.startsAt)) return "upcoming"
  return "onSale"
}

/** «Quedan Q de N». */
export function editionLeft(edition: BidkeaEdition): number {
  return Math.max(0, edition.tirada - edition.taken)
}

/** How much of the bar is filled: the share already gone, 0..100. */
export function editionPctGone(edition: BidkeaEdition): number {
  if (edition.tirada <= 0) return 100
  return Math.min(100, Math.round((100 * edition.taken) / edition.tirada))
}

/** «07» of 40, «007» of 100: as the server names the delivered piece. */
export function padEditionNumber(n: number, tirada: number): string {
  return String(n).padStart(Math.max(2, String(tirada).length), "0")
}

/** Why the add button is off for a numbered piece, or null when it can be added (RF-60, RF-61). */
export type EditionBlock = "owned" | "soldOut" | "closed" | "upcoming" | "inCesta"

export function editionAddBlock(edition: BidkeaEdition, now: number, inCesta: boolean): EditionBlock | null {
  const state = editionState(edition, now)
  if (state === "mine") return "owned"
  if (state !== "onSale") return state
  return inCesta ? "inCesta" : null
}

/**
 * «Termina en 2 d 6 h» / «5 h 12 min» / «12 min»: the copy key and its values for the time left
 * until `iso`, or null once it has passed. Under a minute still reads «1 min».
 */
export type TimeLeftText =
  | { key: "days"; values: { days: number; hours: number } }
  | { key: "hours"; values: { hours: number; minutes: number } }
  | { key: "minutes"; values: { minutes: number } }

export function timeLeftText(iso: string, now: number): TimeLeftText | null {
  const ms = Date.parse(iso) - now
  if (!(ms > 0)) return null
  const minutesTotal = Math.max(1, Math.floor(ms / 60_000))
  const days = Math.floor(minutesTotal / 1440)
  const hours = Math.floor((minutesTotal % 1440) / 60)
  const minutes = minutesTotal % 60
  if (days > 0) return { key: "days", values: { days, hours } }
  if (hours > 0) return { key: "hours", values: { hours, minutes } }
  return { key: "minutes", values: { minutes } }
}

/**
 * The clock the edition texts read, ticking every `stepMs` (30 s: the texts show minutes at most).
 * A run that opens or closes while the page is open changes state on the next tick.
 */
export function useCoarseNow(stepMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), stepMs)
    return () => window.clearInterval(id)
  }, [stepMs])
  return now
}
