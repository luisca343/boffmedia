import type { RoadRestrictionEdit } from "@/services/mcef/mcefApi"
import type { Direction, Issue, Work } from "../../_types/viaria"
import type { RoadMap } from "./roadAdapter"
import { buildRestrictionAdd, buildRestrictionRemove, REASON_MAX } from "./restrictions"

/**
 * Cierres de obra y de parte en Wingull Roads. Roads asigna el identificador de cada causa en el servidor, así que el
 * vínculo con la obra o el parte viaja en el texto del motivo («obra #12 · …», «parte #4 · …»): la marca es estable,
 * empieza el motivo y se lee de vuelta con `parseCauseSource`. Toda escritura se precede de una lectura, de modo que
 * repetir una orden nunca añade una segunda causa ni quita una ajena. Pura: el puerto aporta la lectura y la escritura.
 */

export type CauseSourceKind = "work" | "cut"

const HEAD: Record<CauseSourceKind, string> = { work: "obra #", cut: "parte #" }

/** The reason sent to Roads: the stable marker first, then the text, never longer than Roads accepts. */
export function causeReason(kind: CauseSourceKind, sourceId: string, text: string): string {
  const clean = text
    .replace(/§/g, " ")
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  const head = `${HEAD[kind]}${sourceId}`
  const room = REASON_MAX - head.length - 3
  const tail = clean.slice(0, Math.max(0, room)).trim()
  return (tail ? `${head} · ${tail}` : head).slice(0, REASON_MAX)
}

/** The work or incident a Roads cause belongs to, read from its reason. Null for causes made by hand. */
export function parseCauseSource(reason: string): { kind: CauseSourceKind; sourceId: string } | null {
  const m = /^(obra|parte) #(\d+)(?: |$)/.exec(reason)
  if (!m) return null
  return { kind: m[1] === "obra" ? "work" : "cut", sourceId: m[2] }
}

export interface ClosurePort {
  /** The live network, or null when the game is not reachable (outside Minecraft). Always a fresh read. */
  read(): Promise<RoadMap | null>
  /** One revision-checked restriction op. `ok: false` carries the Roads code (or `unknown`). */
  apply(edit: RoadRestrictionEdit): Promise<{ ok: true } | { ok: false; code: string }>
}

export type ClosureOutcome =
  | { status: "applied" }
  | { status: "pending"; reason: "offline" | "failed" }
  | { status: "refused"; code: string }

const MAX_ATTEMPTS = 2
/** Upper bound of removals for one source: its cause plus any duplicates an older client left. */
const MAX_RELEASES = 8

function segmentOfKey(map: RoadMap, key: string): string | null {
  for (const [segmentId, k] of map.keys) if (k === key) return segmentId
  return null
}

function causeOf(map: RoadMap, segmentId: string, kind: CauseSourceKind, sourceId: string) {
  return map.net.causes.find((c) => c.segmentId === segmentId && c.kind === kind && c.sourceId === sourceId) ?? null
}

export interface CauseTarget {
  kind: CauseSourceKind
  sourceId: string
  key: string
}

export interface EnsureInput extends CauseTarget {
  direction: Direction
  reason: string
}

/**
 * Makes sure the cause exists. Reads first: an existing cause means nothing to do (idempotent retry). A stale
 * revision is read again once; a second stale answer is refused, never forced.
 */
export async function ensureCause(port: ClosurePort, input: EnsureInput): Promise<ClosureOutcome> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const map = await port.read()
    if (!map) return { status: "pending", reason: "offline" }
    if (!map.causes) return { status: "refused", code: "unsupported" }
    const segmentId = segmentOfKey(map, input.key)
    if (!segmentId) return { status: "refused", code: "unknown_key" }
    if (causeOf(map, segmentId, input.kind, input.sourceId)) return { status: "applied" }
    const built = buildRestrictionAdd({
      expectedRevision: map.revision,
      key: input.key,
      direction: input.direction,
      reason: input.reason,
      kind: input.kind,
    })
    if (!built.ok) return { status: "refused", code: built.error }
    const out = await port.apply(built.edit)
    if (out.ok) return { status: "applied" }
    if (out.code === "stale_revision") continue
    if (out.code === "unknown" || out.code === "busy") return { status: "pending", reason: "failed" }
    return { status: "refused", code: out.code }
  }
  return { status: "refused", code: "stale_revision" }
}

/**
 * Removes every cause of this source. Other causes of the same key stay; a missing cause is already removed. Every
 * duplicate goes too (an earlier client could add a second one), one revision-checked op at a time; a stale revision
 * is retried a bounded number of times, never forced.
 */
export async function releaseCause(port: ClosurePort, target: CauseTarget): Promise<ClosureOutcome> {
  let stale = 0
  for (let step = 0; step < MAX_RELEASES; step++) {
    const map = await port.read()
    if (!map) return { status: "pending", reason: "offline" }
    if (!map.causes) return { status: "refused", code: "unsupported" }
    const segmentId = segmentOfKey(map, target.key)
    if (!segmentId) return { status: "refused", code: "unknown_key" }
    const cause = causeOf(map, segmentId, target.kind, target.sourceId)
    if (!cause) return { status: "applied" }
    const built = buildRestrictionRemove({ expectedRevision: map.revision, key: target.key, causeId: cause.id })
    if (!built.ok) return { status: "refused", code: built.error }
    const out = await port.apply(built.edit)
    if (out.ok) continue
    if (out.code === "stale_revision" && ++stale < MAX_ATTEMPTS) continue
    if (out.code === "stale_revision") return { status: "refused", code: "stale_revision" }
    if (out.code === "unknown" || out.code === "busy") return { status: "pending", reason: "failed" }
    return { status: "refused", code: out.code }
  }
  return { status: "pending", reason: "failed" }
}

export interface WorkClosureInput {
  workId: string
  key: string
  /** The work closes the road (`closesRoad`). A work that does not close has nothing to apply. */
  closes: boolean
  direction: Direction
  reason: string
  /** `present` after starting or resuming, `absent` after finishing or cancelling, `keep` when pausing. */
  want: "present" | "absent" | "keep"
}

/** The closure of one work after its API transition succeeded. Pausing keeps the cause; other works are not touched. */
export function syncWorkClosure(port: ClosurePort, input: WorkClosureInput): Promise<ClosureOutcome> {
  if (!input.closes || input.want === "keep") return Promise.resolve({ status: "applied" })
  const target: CauseTarget = { kind: "work", sourceId: input.workId, key: input.key }
  if (input.want === "absent") return releaseCause(port, target)
  return ensureCause(port, {
    ...target,
    direction: input.direction,
    reason: causeReason("work", input.workId, input.reason),
  })
}

export interface CutClosureInput {
  issueId: string
  key: string
  /** Confirmed physical cut of the report. A cut is recorded and never removed by the web (domain rule). */
  confirmed: boolean
  reason: string
}

/** The physical cut of a confirmed report: a `cut` cause on the report's link, both directions. */
export function syncCutClosure(port: ClosurePort, input: CutClosureInput): Promise<ClosureOutcome> {
  if (!input.confirmed) return Promise.resolve({ status: "applied" })
  return ensureCause(port, {
    kind: "cut",
    sourceId: input.issueId,
    key: input.key,
    direction: "both",
    reason: causeReason("cut", input.issueId, input.reason),
  })
}

export interface PendingClosure {
  kind: CauseSourceKind
  /** Work id or issue id. */
  id: string
  want: "present" | "absent"
}

/**
 * Closures the registers ask for but the network does not show yet: an active or paused work without its cause, a
 * finished or cancelled one still holding it, a confirmed cut without its cause. Derived from both sources, so a
 * closure is never stored as «pending» and nothing needs a database column for it.
 */
export function pendingClosures(map: RoadMap, works: readonly Work[], issues: readonly Issue[]): PendingClosure[] {
  const out: PendingClosure[] = []
  const has = (segmentId: string, kind: CauseSourceKind, id: string) => causeOf(map, segmentId, kind, id) !== null
  for (const w of works) {
    if (!w.closes) continue
    const live = w.state === "active" || w.state === "paused"
    const done = w.state === "finished" || w.state === "cancelled"
    if (live && !has(w.segmentId, "work", w.id)) out.push({ kind: "work", id: w.id, want: "present" })
    if (done && has(w.segmentId, "work", w.id)) out.push({ kind: "work", id: w.id, want: "absent" })
  }
  for (const i of issues) {
    // A solved report no longer asks for its cut: from then on the road can be reopened, and stays open.
    if (i.cutConfirmed && i.state !== "resolved" && !has(i.segmentId, "cut", i.id)) out.push({ kind: "cut", id: i.id, want: "present" })
  }
  return out
}
