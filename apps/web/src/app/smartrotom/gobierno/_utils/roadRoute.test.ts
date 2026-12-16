import { describe, expect, it } from "vitest"
import type { RoadView } from "@/services/mcef/mcefApi"
import { shortestRoute } from "./roadRoute"

function network(): RoadView {
  return {
    version: "lab",
    nodes: ["Paso Norte", "Puente", "Sierra", "Rotonda", "Mirador", "Villa Oeste"].map((label, x) => ({
      label,
      cell: { x, z: 0 },
      advertised: true,
      code: "",
      group: "",
      road: "",
    })),
    links: [
      [0, 1, 68],
      [1, 2, 375],
      [1, 3, 56],
      [0, 4, 348],
      [4, 3, 346],
      [4, 3, 665],
      [4, 5, 722],
    ].map(([a, b, length]) => ({
      a,
      b,
      length,
      closed: false,
      broken: false,
      path: [],
    })),
  }
}

describe("Wingull route preview", () => {
  it("uses built lengths in both directions without changing the server view", () => {
    const view = network()
    expect(shortestRoute(view, 1, 3)?.distance).toBe(56)
    expect(shortestRoute(view, 1, 3, 2)).toEqual({ nodes: [1, 0, 4, 3], links: [0, 3, 4], distance: 762 })
    expect(shortestRoute(view, 3, 1, 2)).toEqual({ nodes: [3, 4, 0, 1], links: [4, 3, 0], distance: 762 })
    expect(view).toEqual(network())
  })
  it("distinguishes parallel sections and ignores broken or closed roads", () => {
    const view = network()
    view.links[2].closed = true
    expect(shortestRoute(view, 4, 3, 4)?.distance).toBe(665)
    view.links[5].broken = true
    expect(shortestRoute(view, 4, 3, 4)).toBeNull()
  })
  it("detects isolated destinations and handles a zero-length itinerary", () => {
    const view = network()
    expect(shortestRoute(view, 0, 5, 6)).toBeNull()
    expect(shortestRoute(view, 2, 2)).toEqual({ nodes: [2], links: [], distance: 0 })
    expect(shortestRoute(view, 0, 9)).toBeNull()
  })
})
