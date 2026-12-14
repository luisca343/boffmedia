import type { Subasta } from "../_types"

// Pure rules behind Sede › Subastas, the bid dialog and the Despacho auction actions. No React, no
// fetching, no copy. The web never computes a charge: it only decides what the screen may offer
// and says why; the server re-checks every bid and moves the money at the close.

/** The smallest raise over the leading bid. Mirrors GOB_RULES.bidStep on the server. */
export const BID_STEP = 200
/** The quick-raise buttons of the bid dialog. */
export const QUICK_STEPS: readonly number[] = [BID_STEP, 500, 1000]
/** The days an officer can extend an auction by. The server accepts exactly these. */
export const EXTEND_DAYS: readonly number[] = [1, 3, 7]
/** The shortest written reason the server accepts for cancelling an auction. */
export const MIN_CANCEL_REASON = 3
/** The runs an officer can pick when convoking an auction. */
export const CONVOKE_DAYS: readonly number[] = [1, 3, 7]

const DAY_MS = 86_400_000

/** «S-0004»: the code citizens read. The server's own `SUB-XXXXXX` code is internal. */
export const auctionRef = (id: number): string => `S-${String(id).padStart(4, "0")}`

const time = (value: unknown): number => {
  const ms = value instanceof Date ? value.getTime() : typeof value === "string" ? Date.parse(value) : Number.NaN
  return Number.isNaN(ms) ? 0 : ms
}

export const endsAtMs = (s: Pick<Subasta, "endsAt">): number => time(s.endsAt)

/** An auction takes bids while it is live and its closing time has not passed. */
export function takesBids(s: Pick<Subasta, "status" | "endsAt">, now: number): boolean {
  return s.status === "live" && endsAtMs(s) > now
}

/** What the next bid must reach: the start price for the first one, then the leading bid plus the step. */
export function minimumBid(s: Pick<Subasta, "bidder" | "startBid" | "currentBid">): number {
  return s.bidder ? s.currentBid + BID_STEP : s.startBid
}

/** What the page shows as the price: the leading bid, or the start price while nobody has bid. */
export function priceOf(s: Pick<Subasta, "bidder" | "startBid" | "currentBid">): number {
  return s.bidder ? s.currentBid : s.startBid
}

export type Outcome = "live" | "sold" | "unsold" | "empty" | "cancelled"

/**
 * How an auction stands. A closed auction with a settlement transaction was sold; one closed with
 * bids but no transaction was left unsold (the leader could not pay); with no bids it was empty.
 */
export function outcomeOf(s: Pick<Subasta, "status" | "bids" | "settledTxId">): Outcome {
  if (s.status === "live") return "live"
  if (s.status === "cancelled") return "cancelled"
  if (s.settledTxId != null) return "sold"
  return s.bids > 0 ? "unsold" : "empty"
}

export type Position = "leading" | "outbid" | "bystander" | "won" | "lost" | "none"

/**
 * Where one player stands in one auction. `bidders` are the people on the bid history the page has
 * (the last 20), so a player whose only bids are older reads as `bystander`/`none` until the server
 * puts them back on the leader's seat.
 */
export function positionOf(
  s: Pick<Subasta, "status" | "bidder" | "bids" | "settledTxId">,
  uuid: string | null,
  bidders: readonly string[],
): Position {
  if (!uuid) return "none"
  const leads = s.bidder?.uuid === uuid
  const took = leads || bidders.includes(uuid)
  if (s.status === "live") return leads ? "leading" : took ? "outbid" : "bystander"
  if (!took) return "none"
  return outcomeOf(s) === "sold" && leads ? "won" : "lost"
}

export type Chip = "curso" | "mias" | "cerradas"

/** Which chips list this auction. «Con pujas tuyas» overlaps the other two, as the design shows. */
export function inChip(chip: Chip, s: Pick<Subasta, "status">, position: Position): boolean {
  if (chip === "curso") return s.status === "live"
  if (chip === "cerradas") return s.status !== "live"
  return position === "leading" || position === "outbid" || position === "won" || position === "lost"
}

/** Which chip an auction opened by a link belongs to: the one a reader would look for it under. */
export const chipOfStatus = (s: Pick<Subasta, "status">): Chip => (s.status === "live" ? "curso" : "cerradas")

/** Soonest closing first among the live ones, then the newest closed ones first. */
export function sortAuctions<T extends Pick<Subasta, "status" | "endsAt">>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const live = Number(b.status === "live") - Number(a.status === "live")
    if (live !== 0) return live
    return a.status === "live" ? endsAtMs(a) - endsAtMs(b) : endsAtMs(b) - endsAtMs(a)
  })
}

/** Whole ₽ from what the player typed (spaces, dots and commas are thousands marks); null if it is not one. */
export function parseAmount(raw: string): number | null {
  const clean = raw.replace(/[\s.,]/g, "")
  if (!/^\d+$/.test(clean)) return null
  const n = Number(clean)
  return Number.isSafeInteger(n) ? n : null
}

export type BidIssue =
  | { kind: "empty" }
  | { kind: "notNumber" }
  | { kind: "belowMinimum"; minimum: number }
  | { kind: "overBalance"; missing: number }

/** Why a typed bid cannot be sent, in the order the dialog reads them; null when it can. */
export function bidIssue(raw: string, minimum: number, balance: number): BidIssue | null {
  if (raw.trim() === "") return { kind: "empty" }
  const amount = parseAmount(raw)
  if (amount === null || amount <= 0) return { kind: "notNumber" }
  if (amount < minimum) return { kind: "belowMinimum", minimum }
  if (amount > balance) return { kind: "overBalance", missing: amount - balance }
  return null
}

/** The amount a quick-raise button leaves in the field: the current entry (or the minimum) plus the step. */
export function raised(raw: string, minimum: number, step: number): number {
  const amount = parseAmount(raw)
  return (amount !== null && amount >= minimum ? amount : minimum) + step
}

/** When the auction ends once extended: counted from the later of its end and now, like the server. */
export function extendedEnd(endsAt: number, now: number, days: number): number {
  return Math.max(endsAt, now) + days * DAY_MS
}

/** The closing time of an auction convoked now for `days` days. */
export const convokedEnd = (now: number, days: number): number => now + days * DAY_MS

/** The plots an officer can convoke: free of owner, vacant or seized. The server refuses a plot with a live auction. */
export function convokable<T extends { id?: number | null; owner?: unknown; status: string }>(plots: readonly T[]): T[] {
  return plots.filter((p) => p.id != null && !p.owner && (p.status === "vacante" || p.status === "embargada"))
}
