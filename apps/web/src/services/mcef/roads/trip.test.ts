import { describe, expect, it } from "vitest"
import type { RoadLink, RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { compassTo, mainRoad, metresTo, tripSteps } from "./trip"

const node = (label: string, x: number, z: number, over: Partial<RoadNode> = {}): RoadNode => ({ cell: { x, z }, label, group: "", code: "", road: "", advertised: label !== "", junctionType: "", ...over })
const link = (a: number, b: number, path: number[], over: Partial<RoadLink> = {}): RoadLink => {
  let length = 0
  for (let i = 2; i < path.length; i += 2) length += Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1])
  return { a, b, length, closed: false, broken: false, path, ...over }
}

// Sur (0,400) goes north to a roundabout (0,0) with four arms; west is Oeste, east is a crossing, north is Norte.
const view: RoadView = {
  version: "t",
  nodes: [
    node("Sur", 0, 400, { code: "N-1" }),
    node("", 0, 0, { junctionType: "roundabout", group: "circle" }),
    node("Oeste", -300, 0, { code: "W-1" }),
    node("", 300, 0, { junctionType: "junction", code: "W-1" }),
    node("Norte", 0, -300),
    node("Mirador", 300, 200),
    node("Este", 600, 0, { code: "W-1" }),
  ],
  links: [
    link(0, 1, [0, 400, 0, 200, 0, 0]),
    link(1, 2, [0, 0, -300, 0]),
    link(3, 1, [300, 0, 150, 0, 0, 0]),
    link(1, 4, [0, 0, 0, -300]),
    link(3, 5, [300, 0, 300, 200]),
    link(3, 6, [300, 0, 600, 0]),
  ],
}

describe("tripSteps", () => {
  it("turns a drawn path into the steps the sign gives", () => {
    // From half way up the first road, right at the roundabout (first exit) and right again at the crossing.
    const steps = tripSteps(view, [0, 300, 0, 200, 0, 0, 150, 0, 300, 0, 300, 200], "Mirador")
    expect(steps?.map((s) => [s.kind, s.at, s.run, s.exit])).toEqual([
      ["depart", 0, 300, undefined],
      ["roundabout", 300, 300, 1],
      ["right", 600, 200, undefined],
      ["arrive", 800, 0, undefined],
    ])
    expect(steps?.map((s) => s.code)).toEqual(["N-1", "W-1", "W-1", null])
    expect(steps?.[1].arms?.others).toHaveLength(2)
  })

  it("names the next place that has a name, never a hidden crossing", () => {
    const path = [0, 300, 0, 0, 150, 0, 300, 0, 600, 0]
    expect(tripSteps(view, path, "Este")?.map((s) => s.toward)).toEqual(["Este", "Este", "Este"])
    const leaked = { ...view, nodes: view.nodes.map((n) => (n.advertised ? n : { ...n, label: "Cruce secreto" })) }
    expect(tripSteps(leaked, path, "Este")?.map((s) => s.toward)).toEqual(["Este", "Este", "Este"])
  })

  it("counts the exits anticlockwise, as the in-game sign does", () => {
    const exit = (path: number[]) => tripSteps(view, [0, 300, 0, 0, ...path], "x")?.[1].exit
    expect([exit([150, 0, 300, 0]), exit([0, -300]), exit([-300, 0])]).toEqual([1, 2, 3])
  })

  it("follows a path that starts and ends inside one road", () => {
    expect(tripSteps(view, [0, 380, 0, 200, 0, 120], "Trueon")?.map((s) => [s.kind, s.at])).toEqual([
      ["depart", 0],
      ["arrive", 260],
    ])
  })

  it("gives up on a path of another network instead of inventing turns", () => {
    expect(tripSteps(view, [0, 400, 5, 5, -300, 0], "Oeste")).toBeNull()
    expect(tripSteps(view, [0, 400], "Oeste")).toBeNull()
  })

  it("finds the road that carries most of the way", () => {
    expect(mainRoad(tripSteps(view, [0, 100, 0, 0, 150, 0, 300, 0, 600, 0], "Este") ?? [])).toBe("W-1")
    expect(mainRoad([])).toBeNull()
  })
})

describe("metresTo", () => {
  it("measures by road, to a junction or to a vehicle beside the road", () => {
    expect(metresTo(view, { x: 0, z: 100 }, { node: 6 })).toBe(700)
    expect(metresTo(view, { x: 0, z: 100 }, { x: 450, z: 10 })).toBe(550)
  })
  it("adds the walk to the road for someone in the middle of a town", () => {
    expect(metresTo(view, { x: -90, z: 200 }, { node: 6 })).toBe(890)
  })
  it("says nothing far from every road or without a way", () => {
    expect(metresTo(view, { x: 0, z: 1100 }, { node: 6 })).toBeNull()
    expect(metresTo({ ...view, links: view.links.map((l, i) => (i === 5 ? { ...l, closed: true } : l)) }, { x: 0, z: 100 }, { node: 6 })).toBeNull()
    expect(metresTo(view, { x: 0, z: 100 }, { x: 450, z: 200 })).toBeNull()
  })
})

it("reads the compass with north at -Z", () => {
  const o = { x: 0, z: 0 }
  expect([compassTo(o, { x: 0, z: -9 }), compassTo(o, { x: 9, z: 0 }), compassTo(o, { x: -9, z: 9 }), compassTo(o, { x: -9, z: -1 })]).toEqual(["n", "e", "sw", "w"])
})
