import { describe, expect, it } from "vitest"
import type { RoadCause, RoadRestrictionEdit, RoadView } from "@/services/mcef/mcefApi"
import type { Issue, Network, Work } from "../../_types/viaria"
import { roadViewToMap, type RoadMap } from "./roadAdapter"
import { causeReason, ensureCause, parseCauseSource, pendingClosures, releaseCause, syncCutClosure, syncWorkClosure, type ClosurePort } from "./closure"

const KEY = "0,0/s>40,0/w"
const SEG = "s0"

function netOf(causes: Network["causes"] = []): Network {
  return {
    version: 1,
    roads: [],
    nodes: [],
    segments: [{ id: SEG, roadId: "", from: "n0", to: "n1", length: 40, samples: [] }],
    causes,
    roundabouts: [],
    assets: [],
    signs: [],
    issues: [],
    works: [],
    audit: [],
  }
}

/** A Roads-like fake: causes with server-assigned ids, a revision that moves on every write, and the same refusals. */
function fakeRoads(opts: { offline?: boolean; causes?: Network["causes"]; revision?: number; staleOnce?: boolean; refuse?: string } = {}) {
  const state = {
    causes: [...(opts.causes ?? [])],
    revision: opts.revision ?? 3,
    applies: [] as RoadRestrictionEdit[],
    reads: 0,
    staleLeft: opts.staleOnce ? 1 : 0,
    nextId: 1,
  }
  const port: ClosurePort = {
    async read(): Promise<RoadMap | null> {
      state.reads++
      if (opts.offline) return null
      return { net: netOf([...state.causes]), keys: new Map([[SEG, KEY]]), causes: true, revision: state.revision }
    },
    async apply(edit) {
      state.applies.push(edit)
      if (opts.refuse) return { ok: false, code: opts.refuse }
      if (state.staleLeft > 0) {
        state.staleLeft--
        state.revision++
        return { ok: false, code: "stale_revision" }
      }
      if (edit.expectedRevision !== state.revision) return { ok: false, code: "stale_revision" }
      if (edit.action === "restriction.add") {
        state.causes.push({
          id: `cause:${state.nextId++}`,
          kind: edit.cause.kind,
          segmentId: SEG,
          direction: edit.cause.direction === "AB" ? "ab" : edit.cause.direction === "BA" ? "ba" : "both",
          reason: edit.cause.reason,
          by: "",
          sourceId: parseCauseSource(edit.cause.reason)?.sourceId ?? null,
        })
      } else {
        state.causes = state.causes.filter((c) => c.id !== edit.causeId)
      }
      state.revision++
      return { ok: true }
    },
  }
  return { port, state }
}

const manualCause = { id: "cause:m", kind: "manual" as const, segmentId: SEG, direction: "both" as const, reason: "Obra ajena", by: "", sourceId: null }

describe("causeReason and parseCauseSource", () => {
  it("puts the stable marker first and never exceeds the Roads limit", () => {
    const reason = causeReason("work", "12", "Renovación integral del firme con señalización nueva")
    expect(reason.length).toBeLessThanOrEqual(32)
    expect(reason.startsWith("obra #12 · ")).toBe(true)
    expect(parseCauseSource(reason)).toEqual({ kind: "work", sourceId: "12" })
  })

  it("strips the forbidden symbol and control characters before sending", () => {
    const reason = causeReason("cut", "4", "Corte §\u0007 en la cuneta")
    expect(reason).not.toContain("§")
    expect(reason).not.toMatch(/[\u0000-\u001F]/)
    expect(parseCauseSource(reason)).toEqual({ kind: "cut", sourceId: "4" })
  })

  it("keeps the marker alone when the text is empty", () => {
    expect(causeReason("work", "7", "   ")).toBe("obra #7")
  })

  it("reads no source from a manual reason", () => {
    expect(parseCauseSource("Cierre manual")).toBeNull()
    expect(parseCauseSource("obra #x")).toBeNull()
  })
})

describe("ensureCause (start or resume a work)", () => {
  const input = { kind: "work" as const, sourceId: "12", key: KEY, direction: "both" as const, reason: causeReason("work", "12", "Firme") }

  it("reads before it writes and adds one cause", async () => {
    const { port, state } = fakeRoads()
    const out = await ensureCause(port, input)
    expect(out).toEqual({ status: "applied" })
    expect(state.reads).toBe(1)
    expect(state.applies).toHaveLength(1)
    expect(state.applies[0]).toMatchObject({ action: "restriction.add", expectedRevision: 3, key: KEY, cause: { kind: "work", direction: "both" } })
  })

  it("is idempotent: a retry after success sends nothing", async () => {
    const { port, state } = fakeRoads()
    await ensureCause(port, input)
    const again = await ensureCause(port, input)
    expect(again).toEqual({ status: "applied" })
    expect(state.applies).toHaveLength(1)
    expect(state.causes.filter((c) => c.sourceId === "12")).toHaveLength(1)
  })

  it("reports pending, with no write, when the game is not reachable", async () => {
    const { port, state } = fakeRoads({ offline: true })
    expect(await ensureCause(port, input)).toEqual({ status: "pending", reason: "offline" })
    expect(state.applies).toHaveLength(0)
  })

  it("reads again once after a stale revision and then succeeds", async () => {
    const { port, state } = fakeRoads({ staleOnce: true })
    expect(await ensureCause(port, input)).toEqual({ status: "applied" })
    expect(state.reads).toBe(2)
    expect(state.applies).toHaveLength(2)
    expect(state.applies[1].expectedRevision).toBe(4)
  })

  it("refuses after two stale answers instead of forcing the write", async () => {
    const { port } = fakeRoads({ refuse: "stale_revision" })
    expect(await ensureCause(port, input)).toEqual({ status: "refused", code: "stale_revision" })
  })

  it("is pending (retryable) on an unknown failure, and refused on a known one", async () => {
    expect(await ensureCause(fakeRoads({ refuse: "unknown" }).port, input)).toEqual({ status: "pending", reason: "failed" })
    expect(await ensureCause(fakeRoads({ refuse: "bad_request" }).port, input)).toEqual({ status: "refused", code: "bad_request" })
  })

  it("refuses a key the network does not publish, without writing", async () => {
    const { port, state } = fakeRoads()
    expect(await ensureCause(port, { ...input, key: "9,9/s>1,1/w" })).toEqual({ status: "refused", code: "unknown_key" })
    expect(state.applies).toHaveLength(0)
  })
})

describe("releaseCause (finish or cancel)", () => {
  it("removes only the work's own cause and keeps the other closures on the link", async () => {
    const own = { id: "cause:w", kind: "work" as const, segmentId: SEG, direction: "both" as const, reason: causeReason("work", "12", "Firme"), by: "", sourceId: "12" }
    const { port, state } = fakeRoads({ causes: [manualCause, own] })
    const out = await releaseCause(port, { kind: "work", sourceId: "12", key: KEY })
    expect(out).toEqual({ status: "applied" })
    expect(state.causes.map((c) => c.id)).toEqual(["cause:m"])
    expect(state.applies[0]).toMatchObject({ action: "restriction.remove", causeId: "cause:w" })
  })

  it("does nothing when the cause is already gone", async () => {
    const { port, state } = fakeRoads({ causes: [manualCause] })
    expect(await releaseCause(port, { kind: "work", sourceId: "12", key: KEY })).toEqual({ status: "applied" })
    expect(state.applies).toHaveLength(0)
  })

  it("reports pending when the game is not reachable, and keeps the cause", async () => {
    const own = { id: "cause:w", kind: "work" as const, segmentId: SEG, direction: "both" as const, reason: "obra #12", by: "", sourceId: "12" }
    const { port, state } = fakeRoads({ offline: true, causes: [own] })
    expect(await releaseCause(port, { kind: "work", sourceId: "12", key: KEY })).toEqual({ status: "pending", reason: "offline" })
    expect(state.applies).toHaveLength(0)
  })
})

describe("syncWorkClosure order and scope", () => {
  const base = { workId: "12", key: KEY, closes: true, direction: "ab" as const, reason: "Firme" }

  it("pausing keeps the cause and does not read the game", async () => {
    const { port, state } = fakeRoads()
    expect(await syncWorkClosure(port, { ...base, want: "keep" })).toEqual({ status: "applied" })
    expect(state.reads).toBe(0)
  })

  it("a work that does not close the road has nothing to apply", async () => {
    const { port, state } = fakeRoads()
    expect(await syncWorkClosure(port, { ...base, closes: false, want: "present" })).toEqual({ status: "applied" })
    expect(state.reads).toBe(0)
  })

  it("starting sends the restriction with the work's direction and marker", async () => {
    const { port, state } = fakeRoads()
    await syncWorkClosure(port, { ...base, want: "present" })
    expect(state.applies[0]).toMatchObject({ action: "restriction.add", cause: { kind: "work", direction: "AB", reason: "obra #12 · Firme" } })
  })
})

describe("syncCutClosure", () => {
  it("adds the cut once for a confirmed report, both directions", async () => {
    const { port, state } = fakeRoads()
    await syncCutClosure(port, { issueId: "4", key: KEY, confirmed: true, reason: "Bache" })
    await syncCutClosure(port, { issueId: "4", key: KEY, confirmed: true, reason: "Bache" })
    expect(state.applies).toHaveLength(1)
    expect(state.applies[0]).toMatchObject({ cause: { kind: "cut", direction: "both", reason: "parte #4 · Bache" } })
  })

  it("does nothing for an unconfirmed report", async () => {
    const { port, state } = fakeRoads()
    expect(await syncCutClosure(port, { issueId: "4", key: KEY, confirmed: false, reason: "x" })).toEqual({ status: "applied" })
    expect(state.reads).toBe(0)
  })
})

describe("pendingClosures", () => {
  const work = (over: Partial<Work>): Work => ({
    id: "12",
    title: "Firme",
    segmentId: SEG,
    issueId: null,
    closes: true,
    state: "active",
    startDate: "2026-12-18",
    endDate: "2026-12-20",
    reason: "Firme",
    ...over,
  })
  const issue = (over: Partial<Issue>): Issue => ({ id: "4", title: "Bache", priority: "normal", segmentId: SEG, assetId: null, state: "pending", cutConfirmed: false, detail: "", ...over })
  const mapWith = (causes: Network["causes"]): RoadMap => ({ net: netOf(causes), keys: new Map([[SEG, KEY]]), causes: true, revision: 1 })

  it("lists an active work without its cause as present, and a finished one still holding it as absent", () => {
    const own = { id: "cause:w", kind: "work" as const, segmentId: SEG, direction: "both" as const, reason: "obra #9", by: "", sourceId: "9" }
    const list = pendingClosures(mapWith([own]), [work({ id: "12" }), work({ id: "9", state: "finished" })], [])
    expect(list).toEqual([
      { kind: "work", id: "12", want: "present" },
      { kind: "work", id: "9", want: "absent" },
    ])
  })

  it("does not list a work that already has its cause, or one that does not close", () => {
    const own = { id: "cause:w", kind: "work" as const, segmentId: SEG, direction: "both" as const, reason: "obra #12", by: "", sourceId: "12" }
    expect(pendingClosures(mapWith([own]), [work({ id: "12" }), work({ id: "13", closes: false })], [])).toEqual([])
  })

  it("lists a confirmed cut without its cause", () => {
    expect(pendingClosures(mapWith([]), [], [issue({ id: "4", cutConfirmed: true })])).toEqual([{ kind: "cut", id: "4", want: "present" }])
    // Solved: the road may be open again, so its cut is no longer asked for.
    expect(pendingClosures(mapWith([]), [], [issue({ id: "4", cutConfirmed: true, state: "resolved" })])).toEqual([])
  })
})

/**
 * Regression of the SL8 in-game run (17-12-2026): the fake above sets `sourceId` itself, so it could not see that the
 * real adapter left it null. This port speaks Roads' own JSON and maps it with `roadViewToMap`, as the game does.
 */
describe("work closure through the real Roads view (SL8 regression)", () => {
  function roadsJson() {
    const state = { causes: [] as RoadCause[], revision: 5, nextId: 1 }
    const view = (): RoadView => ({
      version: "v1",
      revision: state.revision,
      nodes: [
        { cell: { x: 0, z: 0 }, label: "Puente", group: "", code: "", road: "", advertised: true },
        { cell: { x: 40, z: 0 }, label: "Sierra", group: "", code: "", road: "", advertised: true },
      ],
      links: [{ a: 0, b: 1, length: 40, closed: state.causes.length > 0, broken: false, path: [0, 0, 40, 0], causes: [...state.causes], key: KEY }],
    })
    const port: ClosurePort = {
      async read() {
        return roadViewToMap(view())
      },
      async apply(edit) {
        if (edit.expectedRevision !== state.revision) return { ok: false, code: "stale_revision" }
        if (edit.action === "restriction.add") {
          state.causes.push({ id: `cause:${state.nextId++}`, kind: edit.cause.kind, direction: edit.cause.direction, reason: edit.cause.reason, key: edit.key })
        } else {
          state.causes = state.causes.filter((c) => c.id !== edit.causeId)
        }
        state.revision++
        return { ok: true }
      },
    }
    return { port, state }
  }
  const base = { workId: "1", key: KEY, closes: true, direction: "both" as const, reason: "Prueba SL8" }

  it("start, pause, resume and finish leave exactly one cause while active and none after", async () => {
    const { port, state } = roadsJson()
    await syncWorkClosure(port, { ...base, want: "present" })
    await syncWorkClosure(port, { ...base, want: "keep" })
    await syncWorkClosure(port, { ...base, want: "present" })
    expect(state.causes).toHaveLength(1)
    await syncWorkClosure(port, { ...base, want: "absent" })
    expect(state.causes).toHaveLength(0)
  })

  it("finishing removes every duplicate a broken client left for the same work, and nothing else", async () => {
    const { port, state } = roadsJson()
    state.causes.push(
      { id: "cause:a", kind: "work", direction: "both", reason: "obra #1 · Prueba SL8", key: KEY },
      { id: "cause:b", kind: "work", direction: "both", reason: "obra #1 · Prueba SL8", key: KEY },
      { id: "cause:m", kind: "manual", direction: "AB", reason: "Cierre ajeno", key: KEY },
    )
    expect(await syncWorkClosure(port, { ...base, want: "absent" })).toEqual({ status: "applied" })
    expect(state.causes.map((c) => c.id)).toEqual(["cause:m"])
  })
})

