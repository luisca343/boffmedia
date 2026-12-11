import type { StarBankPaymentRequest } from "@boffmedia/shared"

/** The API takes 1..20 payers per request group; the picker stops at this many. */
export const MAX_PAYERS = 20

export interface SplitShares {
  /** People the total is divided between (the payers, plus the requester when counted). */
  n: number
  /** What each person owes. */
  each: number
  /** Rounding leftover: it is asked of nobody and stays with the requester. */
  left: number
  /** The requester's own share: the leftover, plus an equal part when "Contarme" is on. */
  mine: number
}

/** Mirrors the server: floor(total / n) each, the remainder stays with the requester. */
export function splitShares(total: number, payers: number, includeMe: boolean): SplitShares {
  const t = Math.max(0, Math.trunc(total) || 0)
  const n = Math.max(1, payers + (includeMe ? 1 : 0))
  const each = Math.floor(t / n)
  const left = t - each * n
  return { n, each, left, mine: includeMe ? each + left : left }
}

export type RequestBlockerKey = "payer" | "noPeople" | "amount" | "amountSplit" | "tooSmall" | "noAccount" | "offline"

export interface RequestDraft {
  split: boolean
  payers: number
  amount: number
  includeMe: boolean
  hasAccount: boolean
  offline: boolean
}

/** Why the request cannot be sent yet, in the order the player should fix them; empty when it can. */
export function requestBlockers(d: RequestDraft): RequestBlockerKey[] {
  const out: RequestBlockerKey[] = []
  if (d.payers === 0) out.push(d.split ? "noPeople" : "payer")
  if (!Number.isFinite(d.amount) || d.amount <= 0) out.push(d.split ? "amountSplit" : "amount")
  else if (d.split && d.payers > 0 && d.amount < d.payers + (d.includeMe ? 1 : 0)) out.push("tooSmall")
  if (!d.hasAccount) out.push("noAccount")
  if (d.offline) out.push("offline")
  return out
}

export interface Figure { amount: number; count: number }

const byNewest = (a: StarBankPaymentRequest, b: StarBankPaymentRequest) => +new Date(b.createdAt) - +new Date(a.createdAt)

/** Requests waiting for the signed-in player to pay. */
export function incomingPending(reqs: readonly StarBankPaymentRequest[]): StarBankPaymentRequest[] {
  return reqs.filter((r) => r.direction === "incoming" && r.status === "pending").sort(byNewest)
}

/** "Te deben" (what others still owe the player) and "Por pagar" (requests only; fines are added by the caller). */
export function requestFigures(reqs: readonly StarBankPaymentRequest[]): { owed: Figure; toPay: Figure } {
  const sum = (rows: readonly StarBankPaymentRequest[]): Figure => ({ amount: rows.reduce((s, r) => s + r.amount, 0), count: rows.length })
  return {
    owed: sum(reqs.filter((r) => r.direction === "outgoing" && r.status === "pending")),
    toPay: sum(incomingPending(reqs)),
  }
}

export interface OutgoingGroup {
  groupId: string
  /** Every request of the group in the window, resolved ones included (they drive the chips). */
  requests: StarBankPaymentRequest[]
  pending: StarBankPaymentRequest[]
  /** Two or more payers = a divided expense; one payer = a plain request. */
  split: boolean
  createdAt: string
}

/** The player's own requests, grouped; a group is listed while at least one request still waits. */
export function outgoingGroups(reqs: readonly StarBankPaymentRequest[]): OutgoingGroup[] {
  const map = new Map<string, StarBankPaymentRequest[]>()
  for (const r of reqs) {
    if (r.direction !== "outgoing") continue
    const key = String(r.groupId)
    map.set(key, [...(map.get(key) ?? []), r])
  }
  const out: OutgoingGroup[] = []
  for (const [groupId, rows] of map) {
    const pending = rows.filter((r) => r.status === "pending")
    if (pending.length === 0) continue
    const sorted = [...rows].sort(byNewest)
    out.push({ groupId, requests: sorted, pending, split: rows.length > 1, createdAt: sorted[0].createdAt })
  }
  return out.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
}
