import { describe, expect, it } from "vitest"
import type { Asset, Cause, Issue, Network, Node, Segment, Work } from "../../_types/viaria"
import { canLift, casesOf, caseSteps, cutOf, entryRoad, familyOf, signItems } from "./board"
import { signDistance } from "./signs"
import { closureImpact, isolatedBy, placeOn, tripLine } from "./impact"
import { roadLine } from "./line"
import { codesAt, endsOf, nodeName } from "./names"
import { planTrip } from "./network"

const node = (id: string, x: number, z: number, name = "", roundabout = false): Node => ({ id, name, code: "", roadId: "", at: { x, z }, advertised: name !== "", roundabout })
const seg = (id: string, roadId: string, a: Node, b: Node): Segment => ({ id, roadId, from: a.id, to: b.id, length: Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z), samples: [a.at, b.at] })
const road = (id: string, code: string) => ({ id, code, name: "", category: "nacional" as const, owner: "teras" as const, requestedSpeed: null })
const cut = (segmentId: string): Cause => ({ id: `c-${segmentId}`, kind: "cut", segmentId, direction: "both", reason: "", by: "", sourceId: null })

// W-1 runs Fuji — ring — Doku — Dento; N-2 leaves the ring to Aoba and comes back to Doku.
const [fuji, ring, doku, dento, aoba] = [node("a", 0, 0, "Fuji"), node("r", 300, 0, "", true), node("d", 700, 0, "Doku"), node("e", 1000, 0, "Dento"), node("o", 500, 400, "Aoba")]
const net: Network = {
  version: 1,
  roads: [road("w1", "W-1"), road("n2", "N-2")],
  nodes: [fuji, ring, doku, dento, aoba],
  // The W-1 is written backwards on purpose: its order in the list says nothing.
  segments: [seg("s3", "w1", dento, doku), seg("s1", "w1", ring, fuji), seg("s2", "w1", ring, doku), seg("s4", "n2", ring, aoba), seg("s5", "n2", aoba, doku)],
  causes: [],
  assets: [],
  signs: [],
  roundabouts: [],
  issues: [],
  works: [],
  audit: [],
}

describe("names", () => {
  it("tells an unnamed roundabout by the roads that meet there", () => {
    expect(codesAt(net, "r")).toEqual(["W-1", "N-2"])
    expect(nodeName(net, ring)).toEqual({ kind: "roundabout", codes: ["W-1", "N-2"] })
    expect(endsOf(net, net.segments[0])).toEqual([{ kind: "place", name: "Dento" }, { kind: "place", name: "Doku" }])
  })
  it("never tells the name of a hidden junction", () => {
    expect(nodeName(net, { ...ring, name: "Cruce secreto" })).toEqual({ kind: "roundabout", codes: ["W-1", "N-2"] })
  })
})

describe("closureImpact", () => {
  it("measures the way round and leaves nobody out when there is one", () => {
    const { now, shut, isolated } = closureImpact(net, "s2")
    expect([now, Math.round(shut ?? 0), isolated]).toEqual([400, 894, []])
  })
  it("names the towns on the small side when the network splits", () => {
    expect(closureImpact(net, "s3")).toEqual({ now: 300, shut: null, isolated: ["Dento"] })
    expect(isolatedBy({ ...net, causes: [cut("s4")] }, "s2")).toEqual(["Fuji"])
  })
  it("starts from the closures there already are", () => {
    expect(closureImpact({ ...net, causes: [cut("s3")] }, "s3").now).toBeNull()
  })
})

describe("roadLine", () => {
  it("lays a road out from west to east with its metres", () => {
    const line = roadLine(net, "w1")
    expect(line.stops.map((s) => [s.nodeId, s.at, s.next])).toEqual([["a", 0, "s1"], ["r", 300, "s2"], ["d", 700, "s3"], ["e", 1000, null]])
    expect([line.length, line.apart]).toEqual([1000, 0])
  })
  it("goes through a town by a street with no code, and never by another road", () => {
    const town = { ...net, segments: net.segments.map((s) => (s.id === "s2" ? { ...s, roadId: "" } : s)) }
    expect(roadLine(town, "w1")).toMatchObject({ length: 1000, apart: 0 })
    expect(roadLine({ ...net, segments: net.segments.map((s) => (s.id === "s2" ? { ...s, roadId: "n2" } : s)) }, "w1")).toMatchObject({ length: 300, apart: 1 })
  })
  it("shows the longest piece of a broken road and counts the rest", () => {
    const broken = { ...net, segments: net.segments.filter((s) => s.id !== "s2") }
    expect(roadLine(broken, "w1")).toMatchObject({ length: 300, apart: 1 })
    expect(roadLine(net, "none")).toEqual({ stops: [], length: 0, apart: 0 })
  })
})

it("draws a trip in the direction it is driven", () => {
  const plan = planTrip(net, "e", "a")
  expect(plan.state === "ready" && tripLine(net, plan.trip)).toEqual([dento.at, doku.at, ring.at, fuji.at])
  expect(placeOn(net.segments[0], 25)).toEqual({ x: 925, z: 0 })
})

describe("signItems", () => {
  const asset = (id: string, over: Partial<Asset> = {}): Asset => ({ id, kind: "gantry", segmentId: "s1", at: 50, facing: "ab", state: "operational", signId: null, ...over })
  const sign = { id: "7", name: "Pórtico", roadCode: "W-1", rows: [] }
  it("joins a sign with what holds it and lists the rest once", () => {
    const items = signItems({ ...net, signs: [sign], assets: [asset("1", { signId: "7" }), asset("2", { kind: "yield" }), asset("3", { state: "removed" }), asset("4", { signId: "99" })] })
    expect(items.map((i) => [i.key, i.asset?.id])).toEqual([["sign:7", "1"], ["asset:2", "2"], ["asset:4", "4"]])
  })
})

describe("casesOf", () => {
  const issue = (id: string, over: Partial<Issue> = {}): Issue => ({ id, title: id, priority: "normal", segmentId: "s1", assetId: null, state: "pending", cutConfirmed: false, detail: "", ...over })
  const work = (id: string, over: Partial<Work> = {}): Work => ({ id, title: id, segmentId: "s1", issueId: null, closes: true, state: "scheduled", startDate: "", endDate: "", reason: "", ...over })
  it("files each work under its report, urgent and open first", () => {
    const cases = casesOf({ ...net, issues: [issue("1", { state: "resolved" }), issue("2"), issue("3", { priority: "urgent" })], works: [work("8", { issueId: "2", state: "finished" }), work("9", { issueId: "2" }), work("5")] })
    expect(cases.map((c) => [c.key, c.work?.id ?? null, c.open])).toEqual([["issue:3", null, true], ["work:5", "5", true], ["issue:2", "9", true], ["issue:1", null, false]])
  })
  it("marks only what the registers say is done", () => {
    const done = (i: Issue | null, w: Work | null) => caseSteps({ issue: i, work: w }).map((s) => `${s.id}${s.done ? "+" : ""}`)
    expect(done(issue("1"), null)).toEqual(["reported+", "review", "solved"])
    expect(done(issue("1", { state: "review", cutConfirmed: true }), work("2", { state: "active" }))).toEqual(["reported+", "cut+", "review+", "work", "solved", "reopened"])
    expect(done(issue("1", { state: "review" }), work("2", { state: "cancelled" }))).toEqual(["reported+", "review+", "solved"])
    expect(done(null, work("2", { state: "active" }))).toEqual(["planned+", "work", "finished"])
  })
  it("lets a road be reopened once the report of its cut is solved, not before", () => {
    const own: Cause = { ...cut("s1"), sourceId: "1" }
    const at = (state: Issue["state"]) => ({ ...net, causes: [own], issues: [issue("1", { state, cutConfirmed: true })] })
    expect(cutOf(at("review"), at("review").issues[0])).toBe(own)
    expect([canLift(at("review"), own), canLift(at("resolved"), own), canLift(net, cut("s1")), canLift(net, { ...own, kind: "work" }), canLift(net, { ...own, kind: "manual" })]).toEqual([false, true, false, false, true])
    expect(caseSteps({ issue: issue("1", { state: "resolved", cutConfirmed: true }), work: null }, true).at(-1)).toEqual({ id: "reopened", done: false })
  })
  it("tells the road of an entry by its action, for the numbers of two registers may be the same", () => {
    const both = { ...net, issues: [issue("12", { segmentId: "s4" })], works: [work("12", { segmentId: "s1" })] }
    expect([entryRoad(both, { action: "issue.report", targetId: "12" }), entryRoad(both, { action: "work.active", targetId: "12" }), entryRoad(both, { action: "road.create", targetId: "road:N-9" }), entryRoad(both, { action: "asset.create", targetId: "activo gantry" })]).toEqual(["N-2", "W-1", "N-9", ""])
  })
})

describe("signDistance", () => {
  const post = (over: Partial<Asset>): Asset => ({ id: "1", kind: "gantry", segmentId: "s2", at: 25, facing: "ab", state: "operational", signId: null, ...over })
  it("measures from the sign onwards, the way it faces", () => {
    // The segment runs from the ring to Doku: a quarter of the way in, 300 of its 400 metres are left.
    expect(signDistance(net, post({}), "doku ")).toBe(300)
    expect(signDistance(net, post({}), "Dento")).toBe(600)
    expect(signDistance(net, post({ facing: "ba" }), "Fuji")).toBe(400)
  })
  it("measures as if nothing were shut, and says nothing of a place it does not know", () => {
    expect(signDistance({ ...net, causes: [cut("s3")] }, post({}), "Dento")).toBe(600)
    expect(signDistance(net, post({}), "Atlantis")).toBeNull()
  })
})

it("files a ledger entry under one filter", () => {
  expect(["issue.cut", "work.paused", "asset.damaged", "road.update", "unknown"].map(familyOf)).toEqual(["reports", "works", "signs", "roads", "all"])
})
