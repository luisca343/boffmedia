import { describe, expect, it } from "vitest"
import type { RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { buildDestinations, searchDestinations } from "./destinations"

const node = (label: string, x: number, over: Partial<RoadNode> = {}): RoadNode => ({ cell: { x, z: 0 }, label, group: "", code: "N-1", road: "", advertised: true, ...over })
const road = (a: number, b: number, from: number, to: number) => ({ a, b, length: Math.abs(to - from), closed: false, broken: false, path: [from, 0, to, 0] })
const network: RoadView = {
  version: "v7",
  nodes: [node("Villa Norte", 0), node("Cruce secreto", 100, { advertised: false }), node("   ", 200), node("Mirador del Sur", 300), node("Doku", 700), node("Doku", 500)],
  links: [road(0, 1, 0, 100), road(1, 2, 100, 200), road(2, 3, 200, 300), road(3, 5, 300, 500), road(5, 4, 500, 700)],
}
const none = { vehicles: [], pending: null, here: null }

describe("buildDestinations", () => {
  it("lists only advertised places with a name, each town once", () => {
    expect(buildDestinations({ network, ...none }).map((d) => [d.name, d.group])).toEqual([
      ["Doku", "town"],
      ["Mirador del Sur", "spot"],
      ["Villa Norte", "town"],
    ])
  })

  it("keeps the node index and the network version in the request", () => {
    expect(buildDestinations({ network, ...none }).find((d) => d.name === "Mirador del Sur")?.request).toEqual({ kind: "node", version: "v7", index: 3 })
  })

  it("sorts by road distance and goes to the nearest way into a town", () => {
    const rows = buildDestinations({ network, ...none, here: { x: 290, z: 0 } })
    expect(rows.map((d) => [d.key, d.metres])).toEqual([
      ["node:3", 10],
      ["node:5", 210],
      ["node:0", 290],
    ])
    expect(rows[0].codes).toEqual(["N-1"])
  })

  it("gives no distance far from every road, but still puts the nearest first", () => {
    const rows = buildDestinations({ network, ...none, here: { x: 600, z: 900 } })
    expect(rows.map((d) => [d.name, d.metres])).toEqual([
      ["Doku", null],
      ["Mirador del Sur", null],
      ["Villa Norte", null],
    ])
  })

  it("adds the marked vehicles and the one from Garaje, once each", () => {
    const a = { ref: "a".repeat(24), model: "Luxon", at: { x: 400, z: 5 } }
    const rows = buildDestinations({ network, vehicles: [a], pending: { ref: a.ref, model: "Luxon" }, here: { x: 300, z: 0 } }).filter((d) => d.group === "vehicle")
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ key: `vehicle:${a.ref}`, name: "Luxon", metres: 100, request: { kind: "vehicle", ref: a.ref } })
    expect(buildDestinations({ network: null, vehicles: [], pending: { ref: "c".repeat(24), model: "Ponchu" }, here: null }).map((d) => d.name)).toEqual(["Ponchu"])
  })
})

it("searches without minding accents or capitals", () => {
  const rows = buildDestinations({ network: { ...network, nodes: network.nodes.map((n, i) => (i === 3 ? { ...n, label: "Mirador del Cañón" } : n)) }, ...none })
  expect(searchDestinations(rows, " CANON ").map((d) => d.name)).toEqual(["Mirador del Cañón"])
  expect(searchDestinations(rows, "")).toHaveLength(3)
  expect(searchDestinations(rows, "Kanto")).toEqual([])
})
