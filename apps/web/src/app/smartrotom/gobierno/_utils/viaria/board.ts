import type { Asset, AssetKind, AuditEntry, Cause, Issue, Network, Sign, Work, WorkState } from "../../_types/viaria"
import { isOpenWork } from "./works"

// ── Señales: signs and equipment in one list ─────────────────────────────────────────────────────────────

/** A row of «Señales»: a saved sign, the thing that stands by the road, or both when one holds the other. */
export interface SignItem {
  key: string
  sign: Sign | null
  asset: Asset | null
}

export const signKey = (id: string) => `sign:${id}`
export const assetKey = (id: string) => `asset:${id}`

export const needsCare = (asset: Asset | null) => asset?.state === "damaged" || asset?.state === "missing"

/** Signs first, then the equipment that holds none. What was withdrawn is not listed. */
export function signItems(net: Network): SignItem[] {
  const standing = net.assets.filter((a) => a.state !== "removed")
  const signs = net.signs.map((sign): SignItem => ({ key: signKey(sign.id), sign, asset: standing.find((a) => a.signId === sign.id) ?? null }))
  const known = new Set(net.signs.map((s) => s.id))
  const rest = standing.filter((a) => a.signId === null || !known.has(a.signId)).map((asset): SignItem => ({ key: assetKey(asset.id), sign: null, asset }))
  return [...signs, ...rest]
}

/** The kinds that can hold a direction sign. */
export const HOLDS_SIGN: readonly AssetKind[] = ["gantry", "directionSign"]

// ── Conservación: reports and works in one list ──────────────────────────────────────────────────────────

/** A row of «Conservación»: a report with the work that repairs it, or a work nobody reported. */
export interface Case {
  key: string
  issue: Issue | null
  /** The work under way, or the last one there was. */
  work: Work | null
  open: boolean
}

export const issueKey = (id: string) => `issue:${id}`
export const workKey = (id: string) => `work:${id}`

const latest = (works: Work[]): Work | null => works.find((w) => isOpenWork(w.state)) ?? works[works.length - 1] ?? null
const URGENCY = { urgent: 0, high: 1, normal: 2 } as const

export function casesOf(net: Network): Case[] {
  const reported = net.issues.map((issue): Case => ({ key: issueKey(issue.id), issue, work: latest(net.works.filter((w) => w.issueId === issue.id)), open: issue.state !== "resolved" }))
  const planned = net.works
    .filter((w) => w.issueId === null || !net.issues.some((i) => i.id === w.issueId))
    .map((work): Case => ({ key: workKey(work.id), issue: null, work, open: isOpenWork(work.state) }))
  const rank = (c: Case) => (c.open ? 0 : 10) + (c.issue ? URGENCY[c.issue.priority] : 1)
  return [...reported, ...planned].sort((a, b) => rank(a) - rank(b))
}

export type StepId = "reported" | "cut" | "review" | "planned" | "work" | "solved" | "finished" | "reopened"
export type CaseStep = { id: StepId; done: boolean }

/**
 * What a case still needs, in order. Only what the registers say: a step is done when its record says so, and the
 * first that is not done is the one under way.
 */
export function caseSteps({ issue, work }: Pick<Case, "issue" | "work">, /** The cut of the report still stands on the road. */ shut = false): CaseStep[] {
  const working = work !== null && work.state !== "cancelled"
  if (!issue) {
    return [
      { id: "planned", done: true },
      { id: "work", done: work?.state === "finished" },
      { id: "finished", done: work?.state === "finished" },
    ]
  }
  const solved = issue.state === "resolved"
  return [
    { id: "reported", done: true },
    ...(issue.cutConfirmed ? [{ id: "cut" as const, done: true }] : []),
    { id: "review", done: solved || issue.state === "review" },
    ...(working ? [{ id: "work" as const, done: solved || work.state === "finished" }] : []),
    { id: "solved", done: solved },
    ...(issue.cutConfirmed ? [{ id: "reopened" as const, done: solved && !shut }] : []),
  ]
}

/** The cut a report put on its road, while it stands. */
export const cutOf = (net: Network, issue: Issue): Cause | null => net.causes.find((c) => c.kind === "cut" && c.sourceId === issue.id && c.segmentId === issue.segmentId) ?? null

/**
 * What reopening a road can lift: a closure made by hand, and the cut of a report that is already solved. A work ends
 * in its own file, an open report keeps its cut, and a break the game itself found is mended on the ground.
 */
export function canLift(net: Network, cause: Cause): boolean {
  if (cause.kind === "manual" || cause.kind === "legacy") return true
  return cause.kind === "cut" && cause.sourceId !== null && net.issues.some((i) => i.id === cause.sourceId && i.state === "resolved")
}

/** What can be done with a work in each state. A work never goes back to being planned. */
export const NEXT_STATES: Record<WorkState, readonly ("active" | "paused" | "finished" | "cancelled")[]> = {
  scheduled: ["active", "cancelled"],
  active: ["finished", "paused"],
  paused: ["active", "cancelled"],
  finished: [],
  cancelled: [],
}

// ── Historial ────────────────────────────────────────────────────────────────────────────────────────────

export const LEDGER_FILTERS = ["all", "reports", "works", "signs", "roads"] as const
export type LedgerFilter = (typeof LEDGER_FILTERS)[number]

const FAMILY: Record<string, LedgerFilter> = { issue: "reports", cause: "reports", work: "works", asset: "signs", sign: "signs", arm: "signs", road: "roads", segment: "roads", node: "roads" }

/** The filter an entry falls under, from the first word of its action. */
export const familyOf = (action: string): LedgerFilter => FAMILY[action.split(".")[0]] ?? "all"

/**
 * The code of the road an entry speaks of, or "". The registers number their records apart, so a report 12 and a
 * work 12 are told by the action, never by the number alone.
 */
export function entryRoad(net: Network, entry: Pick<AuditEntry, "action" | "targetId">): string {
  const id = entry.targetId
  const of = (segmentId: string | undefined) => {
    const roadId = net.segments.find((s) => s.id === segmentId)?.roadId
    return net.roads.find((r) => r.id === roadId)?.code ?? ""
  }
  switch (familyOf(entry.action)) {
    case "reports":
      return of(net.issues.find((i) => i.id === id)?.segmentId ?? id)
    case "works":
      return of(net.works.find((w) => w.id === id)?.segmentId)
    case "signs":
      return net.signs.find((s) => s.id === id)?.roadCode ?? of(net.assets.find((a) => a.id === id)?.segmentId)
    default:
      return id.startsWith("road:") ? id.slice(5) : of(id)
  }
}
