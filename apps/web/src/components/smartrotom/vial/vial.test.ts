import { describe, expect, it } from "vitest"
import type { RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { roadDistance } from "./distance"
import { fitFrame, keepInside, Ledger, pointAt, scaleBar, toScreen } from "./frame"
import { isTerasWorld, placeNear, roadKind, toPlan } from "./plan"

const node = (label: string, x: number, z: number, over: Partial<RoadNode> = {}): RoadNode => ({ cell: { x, z }, label, group: "", code: "", road: "", advertised: true, ...over })
const view = (nodes: RoadNode[], links: RoadView["links"] = []): RoadView => ({ version: "t", nodes, links })
const link = (a: number, b: number, over = {}) => ({ a, b, length: 10, closed: false, broken: false, path: [0, 0, 10, 0], ...over })

describe("plan", () => {
  it("knows a road code and nothing else", () => {
    expect([roadKind("W-1"), roadKind("N-25"), roadKind("circle"), roadKind("Wingull"), roadKind(undefined)]).toEqual(["W", "N", null, null, null])
  })
  it("gives a link the code both ends agree on, or the only one there is, and never guesses", () => {
    const plan = toPlan(view([node("a", 0, 0, { group: "W-1" }), node("b", 1, 0, { group: "W-1" }), node("c", 2, 0, { group: "circle" }), node("d", 3, 0, { group: "N-2" })], [link(0, 1), link(1, 2), link(1, 3), link(2, 2, { broken: true })]))
    expect(plan.roads.map((r) => [r.code, r.shut])).toEqual([["W-1", false], ["W-1", false], [null, false], [null, true]])
  })
  it("believes the road a link says it belongs to, and falls back when it says nothing", () => {
    const ends = [node("a", 0, 0, { group: "J9", code: "J9" }), node("b", 1, 0, { code: "W-1" })]
    expect(toPlan(view(ends, [link(0, 1, { via: "N-20" }), link(0, 1, { via: "" }), link(0, 1)])).roads.map((r) => [r.code, r.kind])).toEqual([["N-20", "N"], ["W-1", "W"], ["W-1", "W"]])
  })
  it("never names a hidden crossing", () => {
    expect(toPlan(view([node("Secreto", 0, 0, { advertised: false }), node("  ", 1, 1), node("Doku", 2, 2)])).places.map((p) => p.name)).toEqual(["Doku"])
  })
  it("names the nearest place only within reach", () => {
    const plan = toPlan(view([node("Doku", 0, 0), node("Dento", 1000, 0)]))
    expect([placeNear(plan, { x: 900, z: 0 }), placeNear(plan, { x: 9000, z: 0 }), placeNear(null, { x: 0, z: 0 })]).toEqual(["Dento", null, null])
  })
  it("keeps every node that carries a town's name, so both sides of it are near it", () => {
    const plan = toPlan(view([node("Doku", 0, 0), node("Doku", 4000, 0)]))
    expect([placeNear(plan, { x: 100, z: 0 }), placeNear(plan, { x: 4100, z: 0 })]).toEqual(["Doku", "Doku"])
  })
  it("draws the relief only over its own world", () => {
    const teras = [node("Doku", 2500, -1300), node("Dento", 3876, 60), node("Akina", 5300, -100)]
    expect(isTerasWorld(toPlan(view(teras)))).toBe(true)
    expect(isTerasWorld(toPlan(view(teras.map((n) => ({ ...n, cell: { x: n.cell.x + 5000, z: n.cell.z } })))))).toBe(false)
  })
})

describe("frame", () => {
  const size = { width: 1000, height: 600 }
  it("centres the points in the space the overlays leave", () => {
    const frame = fitFrame([{ x: 0, z: 0 }, { x: 1000, z: 0 }], size, { left: 400, right: 0, top: 0, bottom: 0 })
    expect(toScreen({ x: 500, z: 0 }, frame, size).x).toBeCloseTo(700)
    expect(toScreen({ x: 0, z: 0 }, frame, size).x).toBeGreaterThanOrEqual(400)
  })
  it("does not zoom without limit on a single point", () => {
    expect(fitFrame([{ x: 5, z: 5 }], size, {}, 0.6).scale).toBe(0.6)
    expect(Number.isFinite(fitFrame([], size).scale)).toBe(true)
  })
  it("slides back over the ground instead of showing past its edge, unless the ground is smaller than the box", () => {
    const ground = { minX: -6000, minZ: -6000, maxX: 6000, maxZ: 6000 }
    expect(keepInside({ x: 5500, z: 0, scale: 0.1 }, { width: 400, height: 200 }, ground)).toEqual({ x: 4000, z: 0, scale: 0.1 })
    expect(keepInside({ x: 5500, z: 0, scale: 0.01 }, { width: 400, height: 200 }, ground).x).toBe(5500)
  })
  it("finds a point along a line", () => {
    expect(pointAt([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }], 0.75)).toEqual({ x: 10, z: 5 })
    expect(pointAt([], 0.5)).toBeNull()
  })
  it("never gives the same space twice", () => {
    const ledger = new Ledger(size)
    const box = { x: 10, y: 10, width: 50, height: 20 }
    expect([ledger.claim(box), ledger.claim({ ...box, x: 40 }), ledger.claim({ ...box, x: 990 })]).toEqual([true, false, false])
  })
  it("picks a round scale bar", () => expect(scaleBar(0.6)).toEqual({ blocks: 100, width: 60 }))
})

it("writes distances like the road signs", () => {
  const say = (n: number) => Object.values(roadDistance(n, "es")).join(" ")
  expect([say(4), say(93), say(994), say(996), say(1460)]).toEqual(["4 m", "90 m", "990 m", "1,0 km", "1,5 km"])
})
