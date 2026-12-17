import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import type { RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { maneuver, navigate, placeName, roundaboutExit } from "./roadGuide"
import { shortestRoute } from "./roadRoute"

// Shared Wingull Roads test network. Source and sketch: examples/red-ensayo.md in Wingull Roads.
const SHA256 = "80f5fbe8b559a7de5ab0487f769e9772b919b0d820adf737f739e0dc0ad6c5c0"
const text = readFileSync(join(__dirname, "__fixtures__", "red-ensayo.json"), "utf8").replace(/\r\n/g, "\n")
const fixture = JSON.parse(text) as {
  fixtureVersion: number
  view: RoadView
  publicNodes: RoadNode[]
  isolated: RoadNode
  states: {
    id: string
    closed: number[]
    broken: number[]
    trips: {
      from: number | "isolated"
      to: number | "isolated"
      distance: number | null
      nodes?: number[][]
    }[]
  }[]
  roundabout: { cases: Case[]; compat: { villaWithoutData: Case } }
}
type Case = {
  id?: string
  closed?: number[]
  broken?: number[]
  at: [number, number]
  to: number
  say: string
  remaining: number
}
// "Rotonda · 2ª salida en 27 m" → 2. Anything else is a plain direction.
const exitIn = (say: string) => Number(/(\d+)ª salida/.exec(say)?.[1] ?? 0) || null
const ISOLATED = fixture.view.nodes.length

function view(state: { closed?: number[]; broken?: number[] }, player: boolean): RoadView {
  return {
    version: fixture.view.version,
    nodes: [...(player ? fixture.publicNodes : fixture.view.nodes), fixture.isolated],
    links: fixture.view.links.map((link, i) => ({
      ...link,
      closed: (state.closed ?? []).includes(i),
      broken: (state.broken ?? []).includes(i),
    })),
  }
}
const id = (ref: number | "isolated") => (ref === "isolated" ? ISOLATED : ref)

describe("red de ensayo compartida", () => {
  it("is the same copy as Wingull Roads", () => {
    expect(createHash("sha256").update(text, "utf8").digest("hex")).toBe(SHA256)
    expect(fixture.fixtureVersion).toBe(2)
  })

  // P0.1 and RED-03: same cost, path and absence of route for the operator and for a player.
  for (const player of [false, true])
    for (const state of fixture.states)
      it(`${player ? "player" : "operator"} · ${state.id}`, () => {
        const road = view(state, player)
        for (const trip of state.trips) {
          const from = id(trip.from),
            to = id(trip.to)
          const route = shortestRoute(road, from, to)
          expect(route?.distance ?? null, JSON.stringify(trip)).toBe(trip.distance)
          if (route && trip.nodes) expect(trip.nodes).toContainEqual(route.nodes)
          const { x, z } = road.nodes[from].cell
          const guide = navigate(road, { x, z }, to)
          if (trip.distance === null) expect(guide.state, JSON.stringify(trip)).not.toBe("ready")
          else {
            expect(guide.state).toBe("ready")
            expect(guide.state === "ready" && guide.distance).toBe(trip.distance)
          }
        }
      })

  it("never carries the operator's names for a hidden node", () => {
    const road = view(fixture.states[0], true)
    expect(JSON.stringify(road)).not.toMatch(/circle|Cruce 0,0/)
    const route = shortestRoute(road, 0, 3)!
    expect(route.nodes).toEqual([0, 1, 3])
    expect(road.nodes[1].label).toBe("")
    expect(placeName(road, route, 1)).toBe("Villa")
    expect(placeName(view(fixture.states[0], false), route, 1)).toBe("Cruce 0,0")
  })
  // GPS-02, D1, D2 and D3: the same exit as the in-game GPS, for the operator and for a player.
  for (const player of [false, true])
    for (const c of fixture.roundabout.cases)
      it(`${player ? "player" : "operator"} roundabout · ${c.id}`, () => {
        const road = view(c, player)
        const guide = navigate(road, { x: c.at[0], z: c.at[1] }, c.to)
        expect(guide.state).toBe("ready")
        if (guide.state !== "ready") return
        expect(guide.distance).toBe(c.remaining)
        expect(guide.turn).toBe("roundabout")
        expect(guide.exit).toBe(exitIn(c.say))
      })

  it("numbers the Gobierno itinerary the same way", () => {
    const road = view({}, true)
    const route = shortestRoute(road, 0, 3)!
    expect(maneuver(road, route, 1)).toBe("roundabout")
    expect(roundaboutExit(road, route, 1)).toBe(2)
    expect(roundaboutExit(road, shortestRoute(road, 3, 0)!, 1)).toBe(1)
  })

  // A server without junctionType: the operator still has the "circle" group, a player gets no exit number.
  it("falls back to the circle group, else to a plain direction", () => {
    const c = fixture.roundabout.compat.villaWithoutData
    const strip = (road: RoadView): RoadView => ({
      ...road,
      nodes: road.nodes.map(({ junctionType: _, ...node }) => node),
    })
    const operator = navigate(strip(view({}, false)), { x: c.at[0], z: c.at[1] }, c.to)
    expect(operator.state === "ready" && [operator.turn, operator.exit]).toEqual(["roundabout", 2])
    const player = navigate(strip(view({}, true)), { x: c.at[0], z: c.at[1] }, c.to)
    expect(player.state === "ready" && [player.turn, player.exit, player.distance]).toEqual([
      "straight",
      null,
      c.remaining,
    ])
  })
})
